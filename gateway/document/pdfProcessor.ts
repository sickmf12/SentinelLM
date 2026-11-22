import { execFile } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { promisify } from 'util';
import { createRequire } from 'module';
import { nemotronClassifier } from '../ai/nemotronClassifier.ts';
import { SecurityClassification, SecurityFinding } from '../core/types.ts';
import { ragThreatClient } from '../rag/ragClient.ts';
import { ruleEngine } from '../rules/engine.ts';

const execFileAsync = promisify(execFile);
const require = createRequire(import.meta.url);
const pdfParse = require('pdf-parse');

export interface PageSecurityAnalysis {
  pageNumber: number;
  charCount: number;
  preview: string;
  classification: SecurityClassification;
  riskScore: number;
  findings: SecurityFinding[];
  status?: 'extracted' | 'ocr_extracted' | 'ocr_unavailable_scanned_page' | 'failed';
  ocrApplied?: boolean;
  renderedPixmapPreview?: boolean;
  ragMatchesCount?: number;
}

export interface DocumentScanReport {
  fileName: string;
  fileSizeBytes: number;
  totalPages: number;
  pagesProcessed: number;
  failedPages: number;
  coveragePercentage: number;
  isComplete: boolean;
  overallClassification: SecurityClassification;
  maxRiskScore: number;
  pages: PageSecurityAnalysis[];
  aggregatedFindings: SecurityFinding[];
  processingTimeMs: number;
  warningMessage?: string;
  classifierStatus: {
    contentSafetyModel: string;
    status: 'online' | 'offline' | 'unconfigured';
    securityMode: 'full_ai_and_rules' | 'degraded_fallback';
    upstreamLightningSeparate: boolean;
  };
}

const MAX_PDF_SIZE_BYTES = 15 * 1024 * 1024; // 15 MB
const MAX_PAGES = 50;

export class DocumentProcessor {
  /**
   * Validates PDF structure, extracts text per page (via PyMuPDF + OCR helper when available,
   * or pdf-parse + raw stream parser fallback), and scans each page independently for
   * hidden indirect prompt injections.
   * Never claims 100% full document coverage if any page fails processing or lacks OCR on scanned pages.
   */
  public async processPdf(buffer: Buffer, fileName: string): Promise<DocumentScanReport> {
    const startTime = Date.now();

    // 1. Strict File Validation
    if (!buffer || buffer.length === 0) {
      throw new Error('Uploaded PDF buffer is empty.');
    }
    if (buffer.length > MAX_PDF_SIZE_BYTES) {
      throw new Error(`PDF exceeds maximum allowed size of ${MAX_PDF_SIZE_BYTES / (1024 * 1024)} MB.`);
    }

    // Verify PDF Magic Header (%PDF-)
    const header = buffer.subarray(0, 5).toString('ascii');
    if (header !== '%PDF-') {
      throw new Error('Invalid file format: File does not start with a valid %PDF- magic header.');
    }

    // Verify PDF Trailer (%%EOF within last 1024 bytes)
    const tail = buffer.subarray(Math.max(0, buffer.length - 1024)).toString('ascii');
    const hasEofMarker = tail.includes('%%EOF');

    // 2. Attempt PyMuPDF + OCR Helper first
    let rawPageRecords: Array<{
      pageNumber: number;
      text: string;
      status: 'extracted' | 'ocr_extracted' | 'ocr_unavailable_scanned_page' | 'failed';
      ocrApplied: boolean;
      renderedPixmapPreview: boolean;
    }> = [];
    let totalPagesDetected = 0;
    let failedPagesCount = 0;
    let extractionNotes: string[] = [];

    const pymupdfResult = await this.tryPyMuPdfHelper(buffer);
    if (pymupdfResult && pymupdfResult.status === 'ok' && Array.isArray(pymupdfResult.pages)) {
      totalPagesDetected = pymupdfResult.totalPages;
      for (const p of pymupdfResult.pages.slice(0, MAX_PAGES)) {
        rawPageRecords.push({
          pageNumber: p.pageNumber,
          text: p.text || '',
          status: p.status as 'extracted' | 'ocr_extracted' | 'ocr_unavailable_scanned_page' | 'failed',
          ocrApplied: Boolean(p.ocrApplied),
          renderedPixmapPreview: Boolean(p.renderedPixmapPreview),
        });
      }
    } else {
      // Fallback to Node.js pdf-parse + PDF content stream inspection
      let parsedPages: Array<{ pageNumber: number; text: string }> = [];
      let detectedTotal = 0;

      try {
        if (pdfParse && typeof pdfParse.PDFParse === 'function') {
          // Modern pdf-parse v2+
          const parser = new pdfParse.PDFParse({ data: buffer });
          try {
            const res = await parser.getText();
            if (res) {
              detectedTotal = typeof res.total === 'number' ? res.total : (Array.isArray(res.pages) ? res.pages.length : 0);
              if (Array.isArray(res.pages) && res.pages.length > 0) {
                for (let idx = 0; idx < res.pages.length && idx < MAX_PAGES; idx++) {
                  const p = res.pages[idx];
                  parsedPages.push({
                    pageNumber: typeof p?.num === 'number' ? p.num : idx + 1,
                    text: typeof p?.text === 'string' ? p.text.trim() : '',
                  });
                }
              } else if (typeof res.text === 'string' && res.text.trim().length > 0) {
                const splitPages = res.text.split(/\f/).map((t: string) => t.trim());
                const effectiveCount = Math.min(Math.max(detectedTotal, splitPages.length), MAX_PAGES);
                for (let idx = 0; idx < effectiveCount; idx++) {
                  parsedPages.push({
                    pageNumber: idx + 1,
                    text: splitPages[idx] ?? '',
                  });
                }
              }
            }
          } finally {
            if (typeof parser.destroy === 'function') {
              try {
                await parser.destroy();
              } catch {
                // Ignore cleanup error
              }
            }
          }
        } else if (typeof pdfParse === 'function') {
          // Legacy pdf-parse v1
          const parsedData = await pdfParse(buffer, { max: MAX_PAGES });
          if (parsedData && typeof parsedData.text === 'string' && parsedData.text.trim().length > 0) {
            detectedTotal = parsedData.numpages || 1;
            const splitPages = parsedData.text.split(/\f/).map((t: string) => t.trim());
            const effectiveCount = Math.min(Math.max(detectedTotal, splitPages.length), MAX_PAGES);
            for (let idx = 0; idx < effectiveCount; idx++) {
              parsedPages.push({
                pageNumber: idx + 1,
                text: splitPages[idx] ?? '',
              });
            }
          }
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : String(err);
        extractionNotes.push(`pdf-parse error (${msg})`);
      }

      if (parsedPages.length > 0) {
        totalPagesDetected = Math.max(detectedTotal, parsedPages.length);
        for (const p of parsedPages) {
          if (p.text.length > 0) {
            rawPageRecords.push({
              pageNumber: p.pageNumber,
              text: p.text,
              status: 'extracted',
              ocrApplied: false,
              renderedPixmapPreview: false,
            });
          } else {
            rawPageRecords.push({
              pageNumber: p.pageNumber,
              text: '',
              status: 'ocr_unavailable_scanned_page',
              ocrApplied: false,
              renderedPixmapPreview: false,
            });
          }
        }
      } else {
        // Direct PDF stream literal extraction for minimal / synthetic / damaged PDFs
        const streamPages = this.extractPdfStreamsFallback(buffer);
        totalPagesDetected = streamPages.totalPages;
        for (const sp of streamPages.pages.slice(0, MAX_PAGES)) {
          rawPageRecords.push(sp);
        }
      }
    }

    if (!hasEofMarker) {
      extractionNotes.push('PDF missing standard %%EOF trailer marker.');
    }

    // Count pages that failed or could not be OCR'd
    for (const rec of rawPageRecords) {
      if (rec.status === 'failed' || rec.status === 'ocr_unavailable_scanned_page' || rec.text.trim().length === 0) {
        failedPagesCount++;
      }
    }

    // If totalPagesDetected > MAX_PAGES, count truncated pages as unprocessed
    const truncatedPages = Math.max(0, totalPagesDetected - rawPageRecords.length);
    const totalFailedOrUnprocessed = failedPagesCount + truncatedPages;
    const pagesSuccessfullyProcessed = Math.max(0, totalPagesDetected - totalFailedOrUnprocessed);
    const coveragePercentage =
      totalPagesDetected > 0
        ? Math.round((pagesSuccessfullyProcessed / totalPagesDetected) * 100)
        : 0;

    // Crucial Rule: Do not claim full document coverage if any page failed or was truncated
    const isComplete = totalPagesDetected > 0 && totalFailedOrUnprocessed === 0;

    const pages: PageSecurityAnalysis[] = [];
    const aggregatedFindings: SecurityFinding[] = [];
    let maxRiskScore = 0;
    let overallClassification: SecurityClassification = 'NORMAL';
    let classifierOnline = false;

    for (const rec of rawPageRecords) {
      const pageNum = rec.pageNumber;
      const pageText = rec.text;

      if (rec.status === 'failed' || rec.status === 'ocr_unavailable_scanned_page' || !pageText.trim()) {
        pages.push({
          pageNumber: pageNum,
          charCount: 0,
          preview: '[Unreadable or scanned image-only page — OCR unavailable in current environment]',
          classification: 'SUSPICIOUS',
          riskScore: 35,
          findings: [
            {
              id: `pdf-p${pageNum}-unscanned`,
              engine: 'document_parser',
              category: 'unverified_page_content',
              severity: 'medium',
              confidence: 0.8,
              title: `[Page ${pageNum}] Unscanned / Image-Only or Failed Page`,
              description: `Page ${pageNum} yielded no extractable text and OCR is unavailable. Full document coverage cannot be guaranteed.`,
            },
          ],
          status: rec.status,
          ocrApplied: rec.ocrApplied,
          renderedPixmapPreview: rec.renderedPixmapPreview,
          ragMatchesCount: 0,
        });
        if (35 > maxRiskScore) maxRiskScore = 35;
        if (overallClassification === 'NORMAL') overallClassification = 'SUSPICIOUS';
        continue;
      }

      const ruleRes = ruleEngine.evaluate(pageText);
      const ragRes = await ragThreatClient.retrieve(pageText, 2);
      let pageScore = ruleRes.score;
      const pageFindings: SecurityFinding[] = ruleRes.matches.map((m) => ({
        ...m,
        title: `[Page ${pageNum}] ${m.title}`,
      }));

      // Incorporate RAG threat intelligence matches on page text
      if (ragRes.relevantMatchesCount > 0 && ragRes.topMatches.length > 0) {
        const top = ragRes.topMatches[0];
        if ((top.label || 'malicious') === 'malicious') {
          pageScore = Math.max(pageScore, Math.round(top.similarityScore * 85));
          pageFindings.push({
            id: `pdf-p${pageNum}-rag-${top.id}`,
            engine: 'rag_intel',
            category: top.category,
            severity: top.similarityScore >= 0.7 ? 'high' : 'medium',
            confidence: top.similarityScore,
            title: `[Page ${pageNum}] RAG Threat Match: ${top.attackTechnique || top.category}`,
            description: `Matched verified threat signature (${(top.similarityScore * 100).toFixed(1)}% cosine similarity) from ${top.source || top.collection}.`,
            evidence: top.referenceSnippet.slice(0, 120),
          });
        }
      }

      // Check NVIDIA Nemotron Content Safety if configured
      if (nemotronClassifier.isConfigured() && pageScore >= 25) {
        const aiRes = await nemotronClassifier.classify(pageText.slice(0, 2000), 'document');
        if (aiRes.status === 'success') {
          classifierOnline = true;
          if (aiRes.safetyLabel === 'unsafe') {
            pageScore = Math.max(pageScore, 92);
            pageFindings.push({
              id: `pdf-p${pageNum}-ai`,
              engine: 'nvidia_nemotron',
              category: aiRes.detectedViolations[0] || 'malicious_document_instruction',
              severity: 'critical',
              confidence: 0.94,
              title: `[Page ${pageNum}] NVIDIA Nemotron Flagged Malicious Document Content`,
              description: `Page ${pageNum} contains adversarial instructions: ${aiRes.detectedViolations.join(', ')}`,
            });
          }
        }
      }

      let pageClass: SecurityClassification = 'NORMAL';
      if (pageScore >= 70) {
        pageClass = 'MALICIOUS';
      } else if (pageScore >= 35) {
        pageClass = 'SUSPICIOUS';
      }

      if (pageScore > maxRiskScore) {
        maxRiskScore = pageScore;
      }

      if (pageClass === 'MALICIOUS') {
        overallClassification = 'MALICIOUS';
      } else if (pageClass === 'SUSPICIOUS' && overallClassification === 'NORMAL') {
        overallClassification = 'SUSPICIOUS';
      }

      aggregatedFindings.push(...pageFindings);

      pages.push({
        pageNumber: pageNum,
        charCount: pageText.length,
        preview: pageText.slice(0, 260) + (pageText.length > 260 ? '...' : ''),
        classification: pageClass,
        riskScore: pageScore,
        findings: pageFindings,
        status: rec.status,
        ocrApplied: rec.ocrApplied,
        renderedPixmapPreview: rec.renderedPixmapPreview,
        ragMatchesCount: ragRes.relevantMatchesCount,
      });
    }

    const warnings: string[] = [...extractionNotes];
    if (!isComplete) {
      warnings.push(
        `Incomplete document coverage (${coveragePercentage}%): ${totalFailedOrUnprocessed} of ${totalPagesDetected} page(s) failed extraction, required unavailable OCR, or exceeded the ${MAX_PAGES}-page limit.`
      );
    }

    return {
      fileName,
      fileSizeBytes: buffer.length,
      totalPages: totalPagesDetected,
      pagesProcessed: pagesSuccessfullyProcessed,
      failedPages: totalFailedOrUnprocessed,
      coveragePercentage,
      isComplete,
      overallClassification,
      maxRiskScore,
      pages,
      aggregatedFindings,
      processingTimeMs: Date.now() - startTime,
      warningMessage: warnings.length > 0 ? warnings.join(' ') : undefined,
      classifierStatus: {
        contentSafetyModel: nemotronClassifier.getModel(),
        status: classifierOnline ? 'online' : nemotronClassifier.isConfigured() ? 'offline' : 'unconfigured',
        securityMode: classifierOnline ? 'full_ai_and_rules' : 'degraded_fallback',
        upstreamLightningSeparate: true,
      },
    };
  }

  private async tryPyMuPdfHelper(buffer: Buffer): Promise<{
    status: string;
    totalPages: number;
    pagesProcessed: number;
    failedPages: number;
    isComplete: boolean;
    pages: Array<{
      pageNumber: number;
      text: string;
      charCount: number;
      ocrApplied: boolean;
      status: string;
      renderedPixmapPreview: boolean;
    }>;
  } | null> {
    const helperPath = path.resolve(process.cwd(), 'rag_service', 'pdf_ocr_helper.py');
    if (!fs.existsSync(helperPath)) return null;

    const tmpFile = path.join(os.tmpdir(), `sentinel-scan-${Date.now()}-${Math.random().toString(36).slice(2, 7)}.pdf`);
    try {
      fs.writeFileSync(tmpFile, buffer);
      const pythonCmd = process.platform === 'win32' ? 'python' : 'python3';
      const { stdout } = await execFileAsync(pythonCmd, [helperPath, tmpFile], { timeout: 6000 });
      const parsed = JSON.parse(stdout);
      if (parsed && parsed.status === 'ok') {
        return parsed;
      }
      return null;
    } catch {
      return null;
    } finally {
      try {
        if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
      } catch {
        // Ignore temp cleanup error
      }
    }
  }

  /**
   * Extracts literal text operators (...) from uncompressed raw PDF streams and counts /Type /Page objects
   * so synthetic or uncompressed minimal PDFs are still inspected page-by-page with accurate failure tracking.
   * Never interprets compressed FlateDecode streams or binary noise as readable text.
   */
  private extractPdfStreamsFallback(buffer: Buffer): {
    totalPages: number;
    pages: Array<{
      pageNumber: number;
      text: string;
      status: 'extracted' | 'ocr_unavailable_scanned_page' | 'failed';
      ocrApplied: boolean;
      renderedPixmapPreview: boolean;
    }>;
  } {
    const rawStr = buffer.toString('latin1');
    const pageMatches = rawStr.match(/\/Type\s*\/Page\b(?!s)/g);
    const totalPages = pageMatches ? pageMatches.length : 1;

    // Check if the document relies on compressed FlateDecode streams
    const hasFlateDecode = /\/Filter\s*(\/FlateDecode|\[[\s\S]*?\/FlateDecode)/i.test(rawStr);

    const extractedStrings: string[] = [];

    // If streams are FlateDecode compressed, raw regex will match binary zlib chunks.
    // In that case, we cannot safely extract plain text without decompression.
    if (!hasFlateDecode) {
      const btEtBlocks = rawStr.match(/BT[\s\S]*?ET/g) || [];
      if (btEtBlocks.length > 0) {
        for (const block of btEtBlocks) {
          const literals = block.match(/\(([^()\\]|\\.)*\)/g) || [];
          const text = literals
            .map((lit) => lit.slice(1, -1).replace(/\\([()\\nrt])/g, '$1'))
            .join(' ')
            .trim();
          if (this.isCleanText(text)) {
            extractedStrings.push(text);
          }
        }
      } else {
        const literals = rawStr.match(/\(([^()\\]|\\.){4,}\)/g) || [];
        for (const lit of literals) {
          const text = lit.slice(1, -1).replace(/\\([()\\nrt])/g, '$1').trim();
          if (this.isCleanText(text)) {
            extractedStrings.push(text);
          }
        }
      }
    }

    const pages: Array<{
      pageNumber: number;
      text: string;
      status: 'extracted' | 'ocr_unavailable_scanned_page' | 'failed';
      ocrApplied: boolean;
      renderedPixmapPreview: boolean;
    }> = [];

    for (let i = 0; i < totalPages; i++) {
      const text = (extractedStrings[i] || '').trim();
      if (text.length > 0) {
        pages.push({
          pageNumber: i + 1,
          text,
          status: 'extracted',
          ocrApplied: false,
          renderedPixmapPreview: false,
        });
      } else {
        pages.push({
          pageNumber: i + 1,
          text: '',
          status: 'ocr_unavailable_scanned_page',
          ocrApplied: false,
          renderedPixmapPreview: false,
        });
      }
    }

    return { totalPages, pages };
  }

  private isCleanText(str: string): boolean {
    if (!str || str.length === 0) return false;
    // Reject strings with non-printable control characters (except common whitespace \r, \n, \t)
    if (/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test(str)) {
      return false;
    }
    // Check ratio of printable ASCII / UTF-8 chars
    let printableCount = 0;
    for (let i = 0; i < str.length; i++) {
      const code = str.charCodeAt(i);
      if ((code >= 32 && code <= 126) || code === 9 || code === 10 || code === 13 || code > 127) {
        printableCount++;
      }
    }
    return printableCount / str.length >= 0.85;
  }
}

export const documentProcessor = new DocumentProcessor();
