#!/usr/bin/env node

/**
 * LAMA Hash Verification
 *
 * Verifies content integrity of Markdown documents by checking
 * SHA256 hashes stored in front-matter.
 *
 * Usage:
 *   node tools/verify-hash.js [--fix] [--repo-path ./]
 */

import fs from "fs/promises";
import path from "path";
import crypto from "crypto";

const VERSION = "1.0.0-alpha";

class HashVerifier {
  constructor(options = {}) {
    this.repoPath = options.repoPath || "./";
    this.fix = options.fix || false;
    this.stats = {
      verified: 0,
      fixed: 0,
      failed: 0,
      missing: 0,
    };
  }

  /**
   * Parse YAML front-matter
   */
  parseFrontMatter(content) {
    const frontMatterRegex = /^---\n([\s\S]*?)\n---/;
    const match = content.match(frontMatterRegex);

    if (!match) {
      return { metadata: {}, content: content, frontMatter: null };
    }

    const yamlContent = match[1];
    const bodyContent = content.slice(match[0].length).trim();

    const metadata = {};
    const lines = yamlContent.split("\n");

    for (const line of lines) {
      const [key, ...valueParts] = line.split(":");
      const value = valueParts.join(":").trim();

      if (key && value) {
        metadata[key.trim()] = value.replace(/"/g, "");
      }
    }

    return {
      metadata,
      content: bodyContent,
      frontMatter: match[0],
    };
  }

  /**
   * Compute SHA256 hash (normalized)
   */
  computeHash(metadata, content) {
    const normalized = JSON.stringify({
      title: metadata.title || "",
      content: content.trim(),
      entities: (metadata.entities || []).sort(),
    });

    return crypto.createHash("sha256").update(normalized).digest("hex");
  }

  /**
   * Verify or fix a single file
   */
  async verifyFile(filePath, relativePath) {
    try {
      const content = await fs.readFile(filePath, "utf-8");
      const {
        metadata,
        content: body,
        frontMatter,
      } = this.parseFrontMatter(content);

      if (!frontMatter) {
        console.log(`  ⚠  ${relativePath} (no front-matter, skipping)`);
        return;
      }

      const computed = this.computeHash(metadata, body);
      const stored = metadata.content_hash;

      if (!stored) {
        console.log(`  ✗ ${relativePath} (missing content_hash)`);
        this.stats.missing++;

        if (this.fix) {
          await this.fixFile(filePath, content, metadata, body, computed);
        }
      } else if (computed === stored) {
        console.log(`  ✓ ${relativePath}`);
        this.stats.verified++;
      } else {
        console.log(`  ✗ ${relativePath} (hash mismatch!)`);
        console.log(`    Expected: ${stored.slice(0, 16)}...`);
        console.log(`    Got:      ${computed.slice(0, 16)}...`);
        this.stats.failed++;

        if (this.fix) {
          await this.fixFile(filePath, content, metadata, body, computed);
        }
      }
    } catch (err) {
      console.error(`  ✗ Error verifying ${relativePath}: ${err.message}`);
      this.stats.failed++;
    }
  }

  /**
   * Fix hash in front-matter
   */
  async fixFile(filePath, fullContent, metadata, body, newHash) {
    try {
      // Update metadata
      metadata.content_hash = newHash;
      metadata.verification_by = "local-fix"; // Would be git commit in production

      // Rebuild front-matter
      let newFrontMatter = "---\n";
      for (const [key, value] of Object.entries(metadata)) {
        newFrontMatter += `${key}: "${value}"\n`;
      }
      newFrontMatter += "---\n\n";

      const newContent = newFrontMatter + body;
      await fs.writeFile(filePath, newContent);

      console.log(`    ↻ Fixed (hash: ${newHash.slice(0, 8)}...)`);
      this.stats.fixed++;
    } catch (err) {
      console.error(`    ✗ Failed to fix: ${err.message}`);
    }
  }

  /**
   * Walk and verify all Markdown files
   */
  async walkMarkdownFiles(dir) {
    try {
      const entries = await fs.readdir(dir, { withFileTypes: true });

      for (const entry of entries) {
        if (entry.name.startsWith(".") || entry.name === "node_modules") {
          continue;
        }

        const fullPath = path.join(dir, entry.name);
        const relativePath = path.relative(this.repoPath, fullPath);

        if (entry.isDirectory()) {
          await this.walkMarkdownFiles(fullPath);
        } else if (entry.name.endsWith(".md")) {
          await this.verifyFile(fullPath, relativePath);
        }
      }
    } catch (err) {
      if (err.code !== "ENOENT") {
        console.error(`  ✗ Error walking ${dir}: ${err.message}`);
      }
    }
  }

  /**
   * Run verification
   */
  async verify() {
    console.log(`\n🔐 LAMA Hash Verifier v${VERSION}`);
    if (this.fix) {
      console.log(`⚠  Running in FIX mode (will update hashes)`);
    }
    console.log(`📁 Scanning: ${this.repoPath}\n`);

    const startTime = Date.now();

    await this.walkMarkdownFiles(this.repoPath);

    const duration = ((Date.now() - startTime) / 1000).toFixed(2);

    console.log(`\n📊 Results:`);
    console.log(`  ✓ Verified: ${this.stats.verified}`);
    console.log(`  ⚠  Missing: ${this.stats.missing}`);
    console.log(`  ✗ Failed: ${this.stats.failed}`);
    if (this.fix) {
      console.log(`  ↻ Fixed: ${this.stats.fixed}`);
    }
    console.log(`\nComplete in ${duration}s\n`);

    if (this.stats.failed > 0 && !this.fix) {
      console.log(`💡 Run with --fix to update hashes\n`);
    }
  }
}

// CLI Entry Point
async function main() {
  const args = process.argv.slice(2);
  const options = {
    repoPath: "./",
    fix: args.includes("--fix"),
  };

  if (args.includes("--help")) {
    console.log(`
LAMA Hash Verifier

Usage:
  node tools/verify-hash.js [options]

Options:
  --fix                Update hashes to match content
  --repo-path PATH     Repository path (default: ./)
  --help               Show this help message
    `);
    process.exit(0);
  }

  const verifier = new HashVerifier(options);
  await verifier.verify();
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});

export { HashVerifier };
