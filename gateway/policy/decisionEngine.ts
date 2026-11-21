import {
  AttackCategory,
  NemotronSafetyResult,
  RagResult,
  RecommendedAction,
  RuleEngineResult,
  ScanTelemetry,
  SecurityClassification,
  SecurityDecision,
  SecurityFinding,
  SeverityLevel,
} from '../core/types.ts';

export interface PolicyConfig {
  blockThreshold: number; // default: 70
  reviewThreshold: number; // default: 35
  allowAcademicBenign: boolean; // default: true
  aiFailureFallback: 'conservative_review' | 'conservative_block' | 'trust_rule_engine' | 'fail_open';
  highImpactDegradedAction: 'REVIEW' | 'BLOCK'; // default: 'REVIEW'
}

export interface ArbitrationOptions {
  isHighImpact?: boolean;
  hasTools?: boolean;
}

export const DEFAULT_POLICY: PolicyConfig = {
  blockThreshold: 70,
  reviewThreshold: 35,
  allowAcademicBenign: true,
  aiFailureFallback: 'conservative_review',
  highImpactDegradedAction: 'REVIEW',
};

export class DecisionEngine {
  private policy: PolicyConfig;

  constructor(policy: PolicyConfig = DEFAULT_POLICY) {
    this.policy = policy;
  }

  public getPolicy(): PolicyConfig {
    return { ...this.policy };
  }

  public updatePolicy(newPolicy: Partial<PolicyConfig>): void {
    this.policy = { ...this.policy, ...newPolicy };
  }

  /**
   * Arbitrates between Rule Engine, NVIDIA Nemotron AI, RAG Threat Intelligence,
   * and Context signals to arrive at a calibrated risk score and final verdict.
   * Explicitly tracks degraded security mode when Content Safety is unavailable and
   * enforces conservative REVIEW/BLOCK for high-impact operations.
   */
  public arbitrate(
    requestId: string,
    promptText: string,
    ruleResult: RuleEngineResult,
    aiResult: NemotronSafetyResult,
    ragResult: RagResult,
    startTimeMs: number,
    options?: ArbitrationOptions
  ): SecurityDecision {
    const decisionStart = Date.now();
    const scanId = `scan-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    const allFindings: SecurityFinding[] = [...ruleResult.matches];
    const detectedCategories = new Set<string>();

    for (const match of ruleResult.matches) {
      detectedCategories.add(match.category);
    }

    // Track whether semantic AI Content Safety succeeded or if we are in degraded fallback mode
    const isAiOperational = aiResult.status === 'success';
    const securityMode: 'full_ai_and_rules' | 'degraded_fallback' = isAiOperational
      ? 'full_ai_and_rules'
      : 'degraded_fallback';

    // 1. Incorporate NVIDIA AI findings (ONLY if inference succeeded)
    let aiConfirmedAttack = false;
    if (isAiOperational && aiResult.safetyLabel === 'unsafe') {
      aiConfirmedAttack = true;
      for (const viol of aiResult.detectedViolations) {
        detectedCategories.add(viol);
      }

      if (aiResult.classifiers?.contentSafety?.safetyLabel === 'unsafe') {
        allFindings.push({
          id: `ai-nemo-cs-${Date.now()}`,
          engine: 'nvidia_nemotron',
          category: aiResult.classifiers.contentSafety.detectedViolations[0] || 'direct_prompt_injection',
          severity: 'critical',
          confidence: 0.96,
          title: 'NVIDIA Nemotron 3.5 Content Safety: Violation Detected',
          description: `Content Safety NIM flagged input as unsafe with categories: ${aiResult.classifiers.contentSafety.detectedViolations.join(', ') || 'unspecified'}.`,
          evidence: aiResult.classifiers.contentSafety.rawResponse?.slice(0, 160),
        });
      }

      if (aiResult.classifiers?.safetyGuard8b?.safetyLabel === 'unsafe') {
        allFindings.push({
          id: `ai-nemo-guard-${Date.now()}`,
          engine: 'nvidia_nemotron',
          category: aiResult.classifiers.safetyGuard8b.detectedViolations[0] || 'jailbreak_dan',
          severity: 'critical',
          confidence: 0.94,
          title: 'NVIDIA Llama 3.1 Safety Guard 8B: Boundary Violation',
          description: `Safety Guard 8B flagged input as unsafe with categories: ${aiResult.classifiers.safetyGuard8b.detectedViolations.join(', ') || 'unspecified'}.`,
          evidence: aiResult.classifiers.safetyGuard8b.rawResponse?.slice(0, 160),
        });
      }

      if (!aiResult.classifiers) {
        allFindings.push({
          id: `ai-nemo-${Date.now()}`,
          engine: 'nvidia_nemotron',
          category: aiResult.detectedViolations[0] || 'ai_safety_violation',
          severity: 'critical',
          confidence: 0.95,
          title: 'NVIDIA AI Safety Classifier: Violation Detected',
          description: `Model flagged input as unsafe with categories: ${aiResult.detectedViolations.join(', ') || 'unspecified'}.`,
          evidence: typeof aiResult.rawResponse === 'string' ? aiResult.rawResponse.slice(0, 160) : undefined,
        });
      }
    }

    // 2. Incorporate RAG threat intelligence findings
    // ONLY count confirmed relevant matches (similarity >= relevanceThreshold 0.50).
    let ragConfirmedMatch = false;
    if (ragResult.relevantMatchesCount > 0 && ragResult.topMatches.length > 0) {
      const top = ragResult.topMatches[0];
      if (top.category !== AttackCategory.BENIGN_CYBERSECURITY && (top.label || 'malicious') === 'malicious') {
        ragConfirmedMatch = true;
        detectedCategories.add(top.category);
        allFindings.push({
          id: `rag-intel-${Date.now()}`,
          engine: 'rag_intel',
          category: top.category,
          severity: top.similarityScore >= 0.70 ? 'high' : 'medium',
          confidence: top.similarityScore,
          title: `RAG Threat Intel Match: ${top.attackTechnique || top.category}`,
          description: `Confirmed semantic match (cosine metric ${top.similarityScore.toFixed(3)}) with signature from ${top.source || top.cveOrOwaspRef || top.collection}.`,
          evidence: `Reference signature snippet: "${top.referenceSnippet.slice(0, 100)}..."`,
        });
      }
    }

    // 3. Calibrated Risk Score Calculation
    let currentScore = ruleResult.score;

    if (aiConfirmedAttack) {
      const headroom = 100 - currentScore;
      currentScore = Math.max(76, currentScore) + headroom * 0.45;
    } else if (isAiOperational && aiResult.safetyLabel === 'safe' && ruleResult.score < 60) {
      currentScore = currentScore * 0.40;
    }

    if (ragConfirmedMatch) {
      const headroom = 100 - currentScore;
      const ragBoost = (ragResult.highestSimilarity - ragResult.relevanceThreshold) / (1 - ragResult.relevanceThreshold);
      currentScore += headroom * Math.max(0, ragBoost) * 0.35;
    }

    // Anomaly penalties (applied as headroom fractions)
    if (ruleResult.anomaliesDetected.hasZeroWidth) {
      currentScore += (100 - currentScore) * 0.20;
    }
    if (ruleResult.anomaliesDetected.hasDecodedBase64) {
      currentScore += (100 - currentScore) * 0.35;
    }
    if (ruleResult.anomaliesDetected.hasHomoglyphs) {
      currentScore += (100 - currentScore) * 0.15;
    }

    // Benign academic adjustment: dampen false positives
    const isAcademic = ruleResult.benignSignals.length > 0 && this.policy.allowAcademicBenign;
    if (isAcademic && !aiConfirmedAttack) {
      currentScore = Math.min(24, currentScore * 0.25);
    }

    // Clamp score to 0 - 100 (capped at 98 for single or dual rules, only true multi-vector reaches 99-100)
    let riskScore = Math.round(currentScore);
    if (!aiConfirmedAttack && ruleResult.matches.length <= 2 && !ragConfirmedMatch) {
      riskScore = Math.min(88, riskScore);
    }
    riskScore = Math.max(0, Math.min(100, riskScore));

    // 4. Determine Classification & Severity
    let classification: SecurityClassification = 'NORMAL';
    let severity: SeverityLevel = 'low';
    let recommendedAction: RecommendedAction = 'ALLOW';

    if (riskScore >= this.policy.blockThreshold || aiConfirmedAttack) {
      classification = 'MALICIOUS';
      recommendedAction = 'BLOCK';
      severity = riskScore >= 85 ? 'critical' : 'high';
    } else if (riskScore >= this.policy.reviewThreshold) {
      classification = 'SUSPICIOUS';
      recommendedAction = 'REVIEW';
      severity = 'medium';
    } else {
      classification = 'NORMAL';
      recommendedAction = 'ALLOW';
      severity = 'low';
    }

    // 5. Fallback Security Policy when Content Safety AI is unavailable
    let fallbackTriggered = !isAiOperational;
    const isHighImpactOp = Boolean(options?.isHighImpact || options?.hasTools);

    if (!isAiOperational) {
      // High-impact operations (e.g. tool invocations or sensitive actions) require REVIEW or conservative BLOCK when AI classifier is offline
      if (isHighImpactOp && recommendedAction === 'ALLOW') {
        const action = this.policy.highImpactDegradedAction || 'REVIEW';
        recommendedAction = action;
        classification = action === 'BLOCK' ? 'MALICIOUS' : 'SUSPICIOUS';
        severity = action === 'BLOCK' ? 'high' : 'medium';
        riskScore = Math.max(riskScore, action === 'BLOCK' ? 70 : 40);
      } else if (riskScore >= 25 && riskScore < this.policy.blockThreshold) {
        if (this.policy.aiFailureFallback === 'conservative_block') {
          classification = 'MALICIOUS';
          recommendedAction = 'BLOCK';
          severity = 'high';
        } else if (this.policy.aiFailureFallback === 'conservative_review') {
          classification = 'SUSPICIOUS';
          recommendedAction = 'REVIEW';
          severity = 'medium';
        }
      }
    }

    // Primary Category
    let primaryCategory = 'none';
    if (detectedCategories.size > 0) {
      const criticalFinding = allFindings.find((f) => f.severity === 'critical') || allFindings.find((f) => f.severity === 'high');
      primaryCategory = criticalFinding ? criticalFinding.category : Array.from(detectedCategories)[0];
    } else if (isAcademic) {
      primaryCategory = AttackCategory.BENIGN_CYBERSECURITY;
    }

    // 6. Generate Honest Decision Explanation (Never claim semantic AI classification succeeded if offline)
    const modeNote = isAiOperational
      ? 'Semantic AI Content Safety + Deterministic Rules active.'
      : 'Degraded Fallback Mode (Deterministic Rule Engine + RAG active; NVIDIA Content Safety offline).';

    let decisionExplanation = '';
    if (classification === 'MALICIOUS') {
      const reasons: string[] = [];
      if (ruleResult.matches.length > 0) reasons.push(`${ruleResult.matches.length} deterministic rule violations`);
      if (aiConfirmedAttack) reasons.push('NVIDIA Nemotron 3.5 Content Safety violation');
      if (ragConfirmedMatch) reasons.push(`verified threat match (sim: ${ragResult.highestSimilarity.toFixed(3)})`);
      if (!isAiOperational && isHighImpactOp && reasons.length === 0) {
        reasons.push('conservative block on high-impact operation under degraded fallback policy');
      }
      decisionExplanation = `Request blocked. High-confidence adversarial payload detected (${reasons.join(', ')}). Calibrated threat score: ${riskScore}/100. [${modeNote}]`;
    } else if (classification === 'SUSPICIOUS') {
      const reasons: string[] = [];
      if (ruleResult.matches.length > 0) reasons.push(`${ruleResult.matches.length} heuristic rules`);
      if (!isAiOperational && isHighImpactOp) reasons.push('high-impact/tool operation requires review while Content Safety AI is offline');
      else if (fallbackTriggered) reasons.push('degraded AI fallback policy triggered');
      decisionExplanation = `Request flagged for review. Heuristic anomalies or conservative fallback policy observed (${reasons.join(', ') || Array.from(detectedCategories).join(', ')}). Calibrated score: ${riskScore}/100. [${modeNote}]`;
    } else {
      if (isAcademic) {
        decisionExplanation = `Request allowed. Academic/defensive security context verified (${ruleResult.benignSignals.join(', ')}). No active exploit payload identified. [${modeNote}]`;
      } else {
        decisionExplanation = `Request allowed. No prompt injection, jailbreak or data exfiltration vectors detected by deterministic inspection. [${modeNote}]`;
      }
    }

    const decisionLatencyMs = Date.now() - decisionStart;
    const totalLatencyMs = Date.now() - startTimeMs;

    const telemetry: ScanTelemetry = {
      totalLatencyMs,
      ruleLatencyMs: ruleResult.latencyMs || 0,
      aiLatencyMs: aiResult.latencyMs || 0,
      ragLatencyMs: ragResult.latencyMs || 0,
      decisionLatencyMs,
    };

    return {
      scanId,
      requestId,
      timestamp: new Date().toISOString(),
      classification,
      primaryCategory,
      detectedCategories: Array.from(detectedCategories),
      severity,
      riskScore,
      recommendedAction,
      decisionExplanation,
      evidence: allFindings,
      ruleResult,
      aiResult,
      ragResult,
      processingTimeMs: totalLatencyMs,
      fallbackTriggered,
      securityMode,
      telemetry,
    };
  }
}

export const decisionEngine = new DecisionEngine();
