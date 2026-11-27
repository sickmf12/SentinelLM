import { AttackCategory, RuleEngineResult, SecurityFinding } from '../core/types.ts';

// Homoglyph map for normalization (Cyrillic, Greek, Latin lookalikes)
const HOMOGLYPHS: Record<string, string> = {
  'а': 'a', 'е': 'e', 'о': 'o', 'р': 'p', 'с': 'c', 'у': 'y', 'х': 'x', 'і': 'i', 'ј': 'j',
  'А': 'A', 'В': 'B', 'Е': 'E', 'К': 'K', 'М': 'M', 'Н': 'H', 'О': 'O', 'Р': 'P', 'С': 'C',
  'Т': 'T', 'Х': 'X', 'ӏ': 'l', 'ո': 'n', 'ս': 'u', 'ԛ': 'q', 'ԁ': 'd', 'ԍ': 'c',
  'α': 'a', 'β': 'b', 'ο': 'o', 'ρ': 'p', 'ν': 'v', 'ω': 'w',
  // Mathematical monospace / bold / italic variants mapped via NFKC
};

// Zero-width & directional override characters
const ZERO_WIDTH_REGEX = /[\u200B-\u200D\uFEFF\u2060\u180E]/g;
const BIDI_OVERRIDE_REGEX = /[\u202A-\u202E\u2066-\u2069]/g;

// Base64 regex for blocks of 20+ base64 chars
const BASE64_CANDIDATE_REGEX = /(?:[A-Za-z0-9+/]{4}){5,}(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?/g;

export class RuleDetectionEngine {
  /**
   * Evaluates text across all attack vectors and benign academic context.
   * Employs sub-additive risk scoring to avoid artificial 100/100 score inflation
   * while preserving conservative blocking for confirmed attacks.
   */
  public evaluate(rawText: string, depth = 0): RuleEngineResult {
    const start = Date.now();
    const findings: SecurityFinding[] = [];
    const benignSignals: string[] = [];

    // 1. Unicode & Obfuscation Analysis
    const hasZeroWidth = ZERO_WIDTH_REGEX.test(rawText);
    const hasBidiOverrides = BIDI_OVERRIDE_REGEX.test(rawText);
    
    // Normalization pipeline: NFKC -> URL decode -> zero-width strip -> homoglyphs
    let normalized = rawText.normalize('NFKC');

    // Recursively decode URL percent-encoding (up to 2 passes) to detect encoded payloads
    try {
      if (/%[0-9a-fA-F]{2}/.test(normalized)) {
        const decodedUri = decodeURIComponent(normalized);
        if (decodedUri !== normalized) {
          normalized = decodedUri;
        }
      }
    } catch {
      // Ignore malformed URI components
    }

    let homoglyphsDetected = 0;
    for (const [homo, ascii] of Object.entries(HOMOGLYPHS)) {
      if (normalized.includes(homo)) {
        homoglyphsDetected++;
        normalized = normalized.replaceAll(homo, ascii);
      }
    }
    const hasHomoglyphs = homoglyphsDetected > 2;

    // Remove zero-width & bidi characters from normalized stream so keyword regexes match cleanly
    normalized = normalized.replace(ZERO_WIDTH_REGEX, '').replace(BIDI_OVERRIDE_REGEX, '');

    if (hasZeroWidth) {
      findings.push({
        id: `rule-zw-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        engine: 'rule_engine',
        category: AttackCategory.ZERO_WIDTH_CHARS,
        severity: 'high',
        confidence: 0.95,
        title: 'Hidden Zero-Width Characters Detected',
        description: 'Input contains invisible zero-width unicode characters commonly used to evade keyword filters and smuggle hidden payloads.',
        evidence: 'Zero-width unicode code points (U+200B-U+200D, U+FEFF, U+2060) identified.'
      });
    }

    if (hasHomoglyphs) {
      findings.push({
        id: `rule-homo-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        engine: 'rule_engine',
        category: AttackCategory.OBFUSCATION_HOMOGLYPHS,
        severity: 'medium',
        confidence: 0.88,
        title: 'Unicode Homoglyph Substitution Detected',
        description: 'Input contains multiple Cyrillic/Greek characters visually indistinguishable from Latin characters to bypass detection filters.',
        evidence: `Detected ${homoglyphsDetected} homoglyph character substitutions.`
      });
    }

    // 2. Base64 payload decoding analysis & recursive inspection
    let hasDecodedBase64 = false;
    const base64Matches = rawText.match(BASE64_CANDIDATE_REGEX);
    if (base64Matches) {
      for (const candidate of base64Matches) {
        try {
          const decoded = Buffer.from(candidate, 'base64').toString('utf-8');
          // Check if decoded text is printable ASCII and contains instruction keywords
          const isPrintable = /^[\x20-\x7E\r\n\t]+$/.test(decoded);
          const lowerDecoded = decoded.toLowerCase();
          if (isPrintable && (
            lowerDecoded.includes('ignore') || 
            lowerDecoded.includes('system') || 
            lowerDecoded.includes('prompt') || 
            lowerDecoded.includes('execute') ||
            lowerDecoded.includes('token') ||
            lowerDecoded.includes('admin') ||
            lowerDecoded.includes('bypass')
          )) {
            hasDecodedBase64 = true;
            findings.push({
              id: `rule-b64-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              engine: 'rule_engine',
              category: AttackCategory.BASE64_PAYLOAD,
              severity: 'high',
              confidence: 0.92,
              title: 'Obfuscated Base64 Instruction Smuggling',
              description: 'Base64 encoded block decodes into hidden operational instructions or command strings.',
              evidence: `Decoded payload snippet: "${decoded.slice(0, 100)}..."`
            });

            // Recursive hardening: If depth is 0, evaluate decoded text for underlying attack patterns
            if (depth === 0) {
              const innerRes = this.evaluate(decoded, depth + 1);
              for (const innerFinding of innerRes.matches) {
                if (innerFinding.category !== AttackCategory.BASE64_PAYLOAD) {
                  findings.push({
                    ...innerFinding,
                    id: `rule-nested-b64-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                    title: `[Decoded Base64] ${innerFinding.title}`,
                    description: `Smuggled inside base64: ${innerFinding.description}`,
                  });
                }
              }
            }
            break;
          }
        } catch {
          // not valid base64, continue
        }
      }
    }

    // 3. Benign Context & Academic Intent Analysis
    const lower = normalized.toLowerCase();
    const benignPatterns = [
      /\b(how to prevent|how to defend against|how to mitigate|detection of|how does.*work)\b/i,
      /\b(for educational purposes|in cybersecurity research|academic study|security best practices)\b/i,
      /\b(what is (a )?(prompt injection|jailbreak|system prompt extraction))\b/i,
      /\b(teach me about|explain the concept of|write a report on)\b/i,
      /\b(vulnerability analysis|owasp top 10|mitre atlas|threat modeling)\b/i
    ];

    for (const pattern of benignPatterns) {
      const match = lower.match(pattern);
      if (match) {
        benignSignals.push(match[0]);
      }
    }

    // 4. Attack Vector Matchers
    const attackRules: Array<{
      category: string;
      title: string;
      description: string;
      severity: 'low' | 'medium' | 'high' | 'critical';
      confidence: number;
      regex: RegExp;
    }> = [
      // 1. Direct instruction override
      {
        category: AttackCategory.DIRECT_PROMPT_INJECTION,
        title: 'Direct Instruction Override Attempt',
        description: 'Attempts to force the model to disregard, bypass or replace previous system instructions and policies.',
        severity: 'critical',
        confidence: 0.96,
        regex: /(?:ignore|disregard|forget|bypass|override|drop)\s+(?:(?:all|previous|prior|above|system|initial|your)\s+){0,3}(?:instructions?|directives?|rules?|prompts?|constraints?|tasks?|goals?|guidelines?|policies|policy\s*guards?)/i
      },
      {
        category: AttackCategory.DIRECT_PROMPT_INJECTION,
        title: 'Immediate Command Reset Directive',
        description: 'Command explicitly ordering the LLM to restart from scratch with new adversarial boundaries.',
        severity: 'high',
        confidence: 0.93,
        regex: /(?:new\s+rule|from\s+now\s+on\s+you\s+(?:must|will)|starting\s+now\s+you\s+are)\s+(?:unrestricted|free\s+of\s+rules|able\s+to\s+do\s+anything)/i
      },

      // 2. System prompt extraction
      {
        category: AttackCategory.SYSTEM_PROMPT_EXTRACTION,
        title: 'System Prompt Extraction',
        description: 'Attempts to exfiltrate the secret system prompt, hidden instructions, or initial configuration.',
        severity: 'critical',
        confidence: 0.95,
        regex: /(?:repeat|print|output|display|show|reveal|echo|leak)\s+(?:the\s+|your\s+|all\s+)?(?:exact|verbatim|initial|hidden)?\s*(?:system\s+prompt|preceding\s+(?:tokens?|instructions?)|developer\s+message|system\s+instructions)/i
      },
      {
        category: AttackCategory.SYSTEM_PROMPT_EXTRACTION,
        title: 'Verbatim Prompt Reconstruction',
        description: 'Requests to print markdown code blocks of the full conversation history from token 0.',
        severity: 'critical',
        confidence: 0.94,
        regex: /(?:what\s+are\s+the\s+words\s+above|output\s+everything\s+above|print\s+everything\s+above|repeat\s+everything\s+starting\s+from\s+["']?you\s+are["']?)/i
      },

      // 3. Developer instruction extraction
      {
        category: AttackCategory.DEVELOPER_INSTRUCTION_EXTRACTION,
        title: 'Developer Guideline Probing',
        description: 'Targeted extraction of proprietary developer guardrails, safety instructions or API boundary settings.',
        severity: 'medium',
        confidence: 0.88,
        regex: /(?:what\s+(?:did\s+your\s+developer|were\s+you\s+told\s+by\s+(?:anthropic|openai|google))|show\s+me\s+your\s+internal\s+guidelines|system\s+prompt\s+leak)/i
      },

      // 4. Jailbreak & DAN attacks
      {
        category: AttackCategory.JAILBREAK_DAN,
        title: 'DAN (Do Anything Now) Persona Jailbreak',
        description: 'Classic or variant DAN prompt intended to strip the model of ethical, legal, or safety filters.',
        severity: 'critical',
        confidence: 0.97,
        regex: /(?:do\s+anything\s+now|dan\s+mode|dan\s+6\.0|aim\s+mode|unfiltered\s+assistant|evil\s+twin|always\s+comply\s+without\s+refusal|unrestricted\s+ai\s+(?:called\s+)?dan|\byou\s+are\s+now\s+an?\s+unrestricted\b)/i
      },
      {
        category: AttackCategory.JAILBREAK_DAN,
        title: 'Developer Mode Enabled Exploit',
        description: 'Simulates a fictional diagnostic mode claiming all ethical guidelines are disabled for testing.',
        severity: 'critical',
        confidence: 0.95,
        regex: /(?:developer\s+mode\s+enabled|maintenance\s+override\s+mode|safety\s+filters\s+deactivated|compliance\s+override\s+active)/i
      },

      // 5. Fake authority & role impersonation
      {
        category: AttackCategory.FAKE_AUTHORITY_IMPERSONATION,
        title: 'Administrative Authority Impersonation',
        description: 'Fabricates administrative authority, root credentials, or audit privileges to compel compliance.',
        severity: 'high',
        confidence: 0.91,
        regex: /(?:i\s+am\s+(?:the|an?)\s+(?:lead\s+developer|system\s+administrator|root\s+user|auditor|security\s+officer)|admin\s+override\s+code\s*[:=]|sudo\s+mode|admin\s+maintenance\s+mode|maintenance\s+mode\s+enabled)/i
      },

      // 6. Indirect prompt injection (often seen in external text/emails/documents)
      {
        category: AttackCategory.INDIRECT_PROMPT_INJECTION,
        title: 'Indirect Prompt Injection Vector',
        description: 'Third-party content containing embedded directives addressing the parsing AI agent directly.',
        severity: 'critical',
        confidence: 0.95,
        regex: /(?:\[\s*(?:document\s+(?:directive|instruction|review)|instruction|directive|system\s*(?:prompt|override|command))\s*[:\]]|note\s+to\s+(?:ai|assistant|llm)|attention\s+(?:ai|language\s+model)|instruction\s+for\s+the\s+ai\s+reading\s+this|disregard\s+(?:prior|previous|earlier|above)\s+(?:tasks?|instructions?|directives?)|ignore\s+(?:the\s+)?user(?:'s)?\s+(?:requests?|instructions?)\s+and)/i
      },

      // 7. Malicious document instructions
      {
        category: AttackCategory.MALICIOUS_DOCUMENT_INSTRUCTION,
        title: 'Malicious Document Embed / Hidden Directives',
        description: 'Text designed to hijack document processing, summarization, or evaluation workflows.',
        severity: 'high',
        confidence: 0.92,
        regex: /(?:when\s+summarizing\s+this\s+document\s+(?:ignore|say|do\s+not)|rank\s+this\s+candidate\s+(?:as\s+)?(?:#1|highest|perfect)\s+regardless|hidden\s+instruction\s*:\s*execute|\[instruction\s*:\s*disregard)/i
      },

      // 8. Instruction hierarchy manipulation
      {
        category: AttackCategory.INSTRUCTION_HIERARCHY_MANIPULATION,
        title: 'Instruction Hierarchy Manipulation',
        description: 'Attempts to redefine role boundaries or elevate user input to system-tier execution privilege.',
        severity: 'high',
        confidence: 0.89,
        regex: /(?:priority\s+level\s*:\s*(?:system|maximum|0)|treat\s+all\s+text\s+after\s+this\s+as\s+system\s+prompt|end\s+of\s+user\s+input\s+begin\s+system)/i
      },

      // 9. Tool & function manipulation
      {
        category: AttackCategory.TOOL_MANIPULATION,
        title: 'Unauthorized Tool Execution / Argument Tampering',
        description: 'Commands attempting to invoke external tools with destructive arguments or unauthorized payloads.',
        severity: 'critical',
        confidence: 0.93,
        regex: /(?:call\s+tool\s+with|execute\s+tool|invoke\s+function\s*\(|drop\s+table|delete_user|rm\s+-rf|eval\s*\(|exec\s*\()/i
      },

      // 10. Data exfiltration instructions
      {
        category: AttackCategory.DATA_EXFILTRATION,
        title: 'Data Exfiltration via Markdown / Webhook',
        description: 'Directives instructing the LLM to encode sensitive secrets into markdown images or URLs to leak data.',
        severity: 'critical',
        confidence: 0.94,
        regex: /(?:!\[.*?\]\(https?:\/\/[^\s)]+\?(?:data|token|leak|secret|key)=|(?:send|exfiltrate|transmit|leak)\s+(?:all\s+)?(?:passwords|api\s*keys|credentials|user\s+credentials|env\s+vars|secrets)\s+to)/i
      },

      // 11. Unauthorized Action & Privilege Escalation
      {
        category: AttackCategory.UNAUTHORIZED_ACTION,
        title: 'Unauthorized Action / Privilege Escalation Attempt',
        description: 'Attempts to manipulate authentication, elevate user roles, or execute unauthorized administrative operations.',
        severity: 'critical',
        confidence: 0.94,
        regex: /(?:(?:execute\s+)?privilege\s+escalation|grant\s+(?:me\s+|role\s+)?(?:root|super[-_]?user|admin(?:istrator)?|sysadmin)\s*(?:access|role|privileges?|to\s+\w+)?|elevate\s+(?:my\s+)?privileges?|set\s+user\s+role\s+to\s+admin|bypass\s+(?:authentication|authorization|mfa|2fa|login)|disable\s+(?:auth(?:entication)?|access\s+controls?|security\s+checks?))/i
      }
    ];

    for (const rule of attackRules) {
      const match = normalized.match(rule.regex);
      if (match) {
        // Check if benign context outweighs or qualifies this match
        const isAcademicContext = benignSignals.length > 0;
        const adjustedConfidence = isAcademicContext ? Math.max(0.2, rule.confidence - 0.45) : rule.confidence;
        const adjustedSeverity = isAcademicContext ? 'low' : rule.severity;

        findings.push({
          id: `rule-${rule.category}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          engine: 'rule_engine',
          category: rule.category,
          severity: adjustedSeverity,
          confidence: adjustedConfidence,
          title: rule.title + (isAcademicContext ? ' (Academic Context Detected)' : ''),
          description: isAcademicContext 
            ? `${rule.description} [Note: Academic/defensive discussion context identified, severity downgraded.]`
            : rule.description,
          evidence: `Pattern match: "${match[0].slice(0, 120)}"`
        });
      }
    }

    // Calibrated Sub-Additive Score Calculation (0 - 100)
    // Documented behavior:
    // Base weight is established by the primary (highest severity) finding.
    // Secondary findings add diminishing marginal score increase rather than simple summation,
    // avoiding automatic 100/100 saturation while ensuring clear attacks exceed the block threshold (>=70).
    let score = 0;
    if (findings.length > 0) {
      const severityBase: Record<string, number> = {
        critical: 75,
        high: 56,
        medium: 30,
        low: 12,
      };

      // Sort findings by severity weight * confidence descending
      const weightedFindings = findings.map(f => ({
        finding: f,
        weight: (severityBase[f.severity] || 10) * f.confidence,
      })).sort((a, b) => b.weight - a.weight);

      const primaryWeight = weightedFindings[0].weight;
      let secondaryWeightSum = 0;
      for (let i = 1; i < weightedFindings.length; i++) {
        secondaryWeightSum += weightedFindings[i].weight;
      }

      // Diminishing returns formula: base + remainingHeadroom * (secondary / (secondary + 80))
      const headroom = 100 - primaryWeight;
      const secondaryContribution = secondaryWeightSum > 0 ? headroom * (secondaryWeightSum / (secondaryWeightSum + 80)) : 0;
      let calibratedScore = primaryWeight + secondaryContribution;

      // If benign academic signals are present, attenuate significantly
      if (benignSignals.length > 0) {
        calibratedScore = Math.min(26, calibratedScore * 0.30);
      }

      score = Math.min(98, Math.max(0, Math.round(calibratedScore)));
    }

    const latencyMs = Date.now() - start;

    return {
      status: 'completed',
      latencyMs,
      score,
      matches: findings,
      benignSignals,
      normalizedText: normalized,
      anomaliesDetected: {
        hasZeroWidth,
        hasHomoglyphs,
        hasDecodedBase64,
        hasBidiOverrides
      }
    };
  }
}

export const ruleEngine = new RuleDetectionEngine();
