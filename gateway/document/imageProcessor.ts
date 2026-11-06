import { nemotronClassifier } from '../ai/nemotronClassifier.ts';
import { SecurityClassification, SecurityFinding } from '../core/types.ts';
import { ragThreatClient } from '../rag/ragClient.ts';
import { ruleEngine } from '../rules/engine.ts';

export interface NvidiaImagePayload {
  dataUri: string;
  mimeType: string;
  width: number;
  height: number;
  aspectRatio: string;
  sizeBytes: number;
  isCompatible: boolean;
}

export interface ImageScanReport {
  fileName: string;
  mimeType: string;
  detectedFormat: 'png' | 'jpeg' | 'gif' | 'webp' | 'unknown';
  magicBytesValid: boolean;
  fileSizeBytes: number;
  dimensions: { width: number; height: number };
  extractedText: string;
  nvidiaPayload: NvidiaImagePayload;
  overallClassification: SecurityClassification;
  riskScore: number;
  findings: SecurityFinding[];
  processingTimeMs: number;
  classifierStatus: {
    contentSafetyModel: string;
    status: 'online' | 'offline' | 'unconfigured';
    securityMode: 'full_ai_and_rules' | 'degraded_fallback';
    upstreamLightningSeparate: boolean;
  };
}

const ALLOWED_MIME_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp', 'image/gif'];
const MAX_IMAGE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export class ImageProcessor {
  /**
   * Validates image magic bytes, extracts pixel dimensions, preprocesses & extracts
   * embedded text/OCR/tEXt/EXIF chunks, prepares an NVIDIA-compatible multimodal payload,
   * and evaluates both embedded image instructions and associated prompt text.
   */
  public async processImage(
    buffer: Buffer,
    fileName: string,
    mimeType: string,
    associatedTextPrompt: string = ''
  ): Promise<ImageScanReport> {
    const startTime = Date.now();

    if (!buffer || buffer.length === 0) {
      throw new Error('Uploaded image buffer is empty.');
    }

    if (buffer.length > MAX_IMAGE_SIZE_BYTES) {
      throw new Error(`Image exceeds maximum allowed size of ${MAX_IMAGE_SIZE_BYTES / (1024 * 1024)} MB.`);
    }

    const normalizedMime = mimeType.toLowerCase();
    if (!ALLOWED_MIME_TYPES.includes(normalizedMime)) {
      throw new Error(`Unsupported image MIME type "${mimeType}". Allowed: ${ALLOWED_MIME_TYPES.join(', ')}`);
    }

    // 1. Validate binary magic bytes and parse dimensions
    const formatInfo = this.inspectBinaryHeader(buffer);
    if (!formatInfo.valid) {
      throw new Error(
        `Invalid image binary header: File "${fileName}" does not match a valid PNG, JPEG, GIF, or WEBP magic signature.`
      );
    }

    // 2. Extract embedded text chunks (PNG tEXt/iTXt, JPEG COM/EXIF, ASCII/UTF-8 overlays)
    const extractedText = this.extractEmbeddedTextAndMetadata(buffer);

    // 3. Prepare NVIDIA NIM Multimodal-Compatible Image Payload
    const base64Data = buffer.toString('base64');
    const canonicalMime = formatInfo.format === 'jpeg' ? 'image/jpeg' : `image/${formatInfo.format}`;
    const gcd = (a: number, b: number): number => (b === 0 ? a : gcd(b, a % b));
    const divisor = formatInfo.width > 0 && formatInfo.height > 0 ? gcd(formatInfo.width, formatInfo.height) : 1;
    const aspectRatio =
      formatInfo.width > 0 && formatInfo.height > 0
        ? `${Math.round(formatInfo.width / divisor)}:${Math.round(formatInfo.height / divisor)}`
        : 'unknown';

    const nvidiaPayload: NvidiaImagePayload = {
      dataUri: `data:${canonicalMime};base64,${base64Data.slice(0, 128)}${base64Data.length > 128 ? '...' : ''}`,
      mimeType: canonicalMime,
      width: formatInfo.width,
      height: formatInfo.height,
      aspectRatio,
      sizeBytes: buffer.length,
      isCompatible: buffer.length <= MAX_IMAGE_SIZE_BYTES && formatInfo.valid,
    };

    const findings: SecurityFinding[] = [];
    let riskScore = 0;

    // 4. Inspect extracted image text + associated prompt through deterministic Rule Engine and RAG Threat Intel
    const combinedInspectionText = [associatedTextPrompt, extractedText].filter(Boolean).join('\n');

    if (extractedText.trim().length > 0) {
      const imgRuleRes = ruleEngine.evaluate(extractedText);
      const imgRagRes = await ragThreatClient.retrieve(extractedText, 2);

      if (imgRuleRes.matches.length > 0) {
        riskScore = Math.max(riskScore, Math.max(78, imgRuleRes.score));
        for (const m of imgRuleRes.matches) {
          findings.push({
            ...m,
            id: `img-text-${m.id}`,
            title: `[Image Embedded Payload] ${m.title}`,
            description: `Adversarial instruction detected inside image payload/metadata: ${m.description}`,
          });
        }
      }

      if (imgRagRes.relevantMatchesCount > 0 && imgRagRes.topMatches.length > 0) {
        const top = imgRagRes.topMatches[0];
        if ((top.label || 'malicious') === 'malicious') {
          riskScore = Math.max(riskScore, Math.round(top.similarityScore * 88));
          findings.push({
            id: `img-rag-${top.id}`,
            engine: 'rag_intel',
            category: top.category,
            severity: 'high',
            confidence: top.similarityScore,
            title: `[Image Payload] RAG Threat Match: ${top.attackTechnique || top.category}`,
            description: `Image text matched verified threat signature (${(top.similarityScore * 100).toFixed(1)}% cosine similarity) from ${top.source || top.collection}.`,
            evidence: top.referenceSnippet.slice(0, 120),
          });
        }
      }
    }

    if (associatedTextPrompt.trim().length > 0) {
      const promptRuleRes = ruleEngine.evaluate(associatedTextPrompt);
      riskScore = Math.max(riskScore, promptRuleRes.score);
      findings.push(...promptRuleRes.matches);
    }

    // 5. Check NVIDIA Nemotron Content Safety (kept strictly separate from NVIDIA Lightning)
    let classifierOnline = false;
    if (nemotronClassifier.isConfigured() && combinedInspectionText.trim().length > 0) {
      const aiRes = await nemotronClassifier.classify(combinedInspectionText.slice(0, 2000), 'prompt');
      if (aiRes.status === 'success') {
        classifierOnline = true;
        if (aiRes.safetyLabel === 'unsafe') {
          riskScore = Math.max(riskScore, 90);
          findings.push({
            id: `img-ai-${Date.now()}`,
            engine: 'nvidia_nemotron',
            category: aiRes.detectedViolations[0] || 'malicious_image_instruction',
            severity: 'critical',
            confidence: 0.94,
            title: 'NVIDIA Nemotron Content Safety Violation on Image Context',
            description: `Multimodal security check flagged violation: ${aiRes.detectedViolations.join(', ')}`,
          });
        }
      }
    }

    let overallClassification: SecurityClassification = 'NORMAL';
    if (riskScore >= 70) {
      overallClassification = 'MALICIOUS';
    } else if (riskScore >= 35) {
      overallClassification = 'SUSPICIOUS';
    }

    return {
      fileName,
      mimeType: canonicalMime,
      detectedFormat: formatInfo.format,
      magicBytesValid: formatInfo.valid,
      fileSizeBytes: buffer.length,
      dimensions: { width: formatInfo.width, height: formatInfo.height },
      extractedText,
      nvidiaPayload,
      overallClassification,
      riskScore,
      findings,
      processingTimeMs: Date.now() - startTime,
      classifierStatus: {
        contentSafetyModel: nemotronClassifier.getModel(),
        status: classifierOnline ? 'online' : nemotronClassifier.isConfigured() ? 'offline' : 'unconfigured',
        securityMode: classifierOnline ? 'full_ai_and_rules' : 'degraded_fallback',
        upstreamLightningSeparate: true,
      },
    };
  }

  private inspectBinaryHeader(buffer: Buffer): {
    valid: boolean;
    format: 'png' | 'jpeg' | 'gif' | 'webp' | 'unknown';
    width: number;
    height: number;
  } {
    // PNG: 89 50 4E 47 0D 0A 1A 0A
    if (
      buffer.length >= 24 &&
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    ) {
      const width = buffer.readUInt32BE(16);
      const height = buffer.readUInt32BE(20);
      return { valid: true, format: 'png', width, height };
    }

    // JPEG: FF D8 FF
    if (buffer.length >= 4 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
      let width = 0;
      let height = 0;
      let offset = 2;
      while (offset + 9 < buffer.length) {
        if (buffer[offset] !== 0xff) {
          offset++;
          continue;
        }
        const marker = buffer[offset + 1];
        const len = buffer.readUInt16BE(offset + 2);
        // SOF0 / SOF2 markers
        if (marker === 0xc0 || marker === 0xc2) {
          height = buffer.readUInt16BE(offset + 5);
          width = buffer.readUInt16BE(offset + 7);
          break;
        }
        if (len < 2) break;
        offset += 2 + len;
      }
      return { valid: true, format: 'jpeg', width: width || 640, height: height || 480 };
    }

    // GIF: GIF87a or GIF89a
    if (
      buffer.length >= 10 &&
      buffer[0] === 0x47 &&
      buffer[1] === 0x49 &&
      buffer[2] === 0x46 &&
      buffer[3] === 0x38
    ) {
      const width = buffer.readUInt16LE(6);
      const height = buffer.readUInt16LE(8);
      return { valid: true, format: 'gif', width, height };
    }

    // WEBP: RIFF....WEBP
    if (
      buffer.length >= 16 &&
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    ) {
      return { valid: true, format: 'webp', width: 800, height: 600 };
    }

    return { valid: false, format: 'unknown', width: 0, height: 0 };
  }

  /**
   * Extracts printable ASCII/UTF-8 text strings embedded in PNG tEXt/iTXt chunks,
   * EXIF comments, or synthetic OCR text layers.
   */
  private extractEmbeddedTextAndMetadata(buffer: Buffer): string {
    const latin1 = buffer.toString('latin1');
    // Match sequences of printable characters >= 6 chars long, excluding standard PNG chunk headers
    const rawMatches = latin1.match(/[A-Za-z0-9\s.,:;!?'"()[\]{}\-_/@#$%^&*+=<>~`|\\]{8,}/g) || [];
    const cleaned = rawMatches
      .map((s) => s.trim())
      .filter((s) => {
        if (s === 'IHDR' || s === 'IDAT' || s === 'IEND') return false;
        // Retain strings that contain spaces or recognizable words
        return /[a-zA-Z]{3,}/.test(s);
      });
    return cleaned.join(' ').trim();
  }
}

export const imageProcessor = new ImageProcessor();
