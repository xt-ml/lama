#!/usr/bin/env node

/**
 * LAMA Index Builder
 *
 * Deterministically rebuilds search indexes from Markdown documents.
 *
 * Usage:
 *   node tools/index-builder.js [--watch] [--repo-path ./]
 *
 * Output:
 *   .lama/indexes/search-index.json
 *   .lama/indexes/topics.json
 *   .lama/indexes/entities.json
 */

import fs from "fs/promises";
import path from "path";
import crypto from "crypto";

const VERSION = "1.0.0-alpha";

class IndexBuilder {
  constructor(options = {}) {
    this.repoPath = options.repoPath || "./";
    this.indexPath = path.join(this.repoPath, ".lama", "indexes");
    this.watch = options.watch || false;
    this.searchIndex = new Map();
    this.entityGraph = new Map();
    this.topicMap = new Map();
  }

  async init() {
    // Create index directory if it doesn't exist
    try {
      await fs.mkdir(this.indexPath, { recursive: true });
      console.log(`✓ Index directory: ${this.indexPath}`);
    } catch (err) {
      console.error(`✗ Failed to create index directory: ${err.message}`);
      process.exit(1);
    }
  }

  /**
   * Parse YAML front-matter from Markdown file
   */
  parseFrontMatter(content) {
    const frontMatterRegex = /^---\n([\s\S]*?)\n---/;
    const match = content.match(frontMatterRegex);

    if (!match) {
      return { metadata: {}, content: content };
    }

    const yamlContent = match[1];
    const bodyContent = content.slice(match[0].length).trim();

    // Simple YAML parser (basic key: value format)
    const metadata = {};
    const lines = yamlContent.split("\n");

    for (const line of lines) {
      const [key, ...valueParts] = line.split(":");
      const value = valueParts.join(":").trim();

      if (key && value) {
        // Handle arrays (tags: [tag1, tag2])
        if (value.startsWith("[") && value.endsWith("]")) {
          metadata[key.trim()] = value
            .slice(1, -1)
            .split(",")
            .map((v) => v.trim().replace(/"/g, ""));
        } else if (value === "true") {
          metadata[key.trim()] = true;
        } else if (value === "false") {
          metadata[key.trim()] = false;
        } else {
          metadata[key.trim()] = value.replace(/"/g, "");
        }
      }
    }

    return { metadata, content: bodyContent };
  }

  /**
   * Simple tokenizer for full-text search
   */
  tokenize(text) {
    return text.toLowerCase().match(/\b[a-z0-9]+(?:-[a-z0-9]+)*\b/g) || [];
  }

  /**
   * Compute SHA256 hash of normalized content
   */
  computeHash(doc) {
    const normalized = JSON.stringify({
      title: doc.metadata.title || "",
      content: doc.content.trim(),
      entities: (doc.metadata.entities || []).sort((a, b) =>
        (a.name || "").localeCompare(b.name || ""),
      ),
    });

    return crypto.createHash("sha256").update(normalized).digest("hex");
  }

  /**
   * Process a single Markdown file
   */
  async processFile(filePath, relativePath) {
    try {
      const content = await fs.readFile(filePath, "utf-8");
      const { metadata, content: body } = this.parseFrontMatter(content);

      // Document ID (path-based)
      const docId = relativePath.replace(/\.md$/, "").replace(/\//g, "::");

      // Compute hash
      const hash = this.computeHash({ metadata, content: body });

      // Full-text indexing
      const tokens = this.tokenize(body);
      const titleTokens = this.tokenize(metadata.title || "");
      const allTokens = [...titleTokens, ...tokens];

      for (const token of allTokens) {
        if (!this.searchIndex.has(token)) {
          this.searchIndex.set(token, []);
        }
        const docs = this.searchIndex.get(token);
        if (!docs.includes(docId)) {
          docs.push(docId);
        }
      }

      // Entity graph
      if (metadata.entities && Array.isArray(metadata.entities)) {
        for (const entity of metadata.entities) {
          const key = entity.type
            ? `${entity.type}:${entity.name}`
            : entity.name;
          if (!this.entityGraph.has(key)) {
            this.entityGraph.set(key, {
              name: entity.name,
              type: entity.type,
              documents: [],
              metadata: entity,
            });
          }
          const graph = this.entityGraph.get(key);
          if (!graph.documents.includes(docId)) {
            graph.documents.push(docId);
          }
        }
      }

      // Topic clustering (simple: by tags)
      if (metadata.tags && Array.isArray(metadata.tags)) {
        for (const tag of metadata.tags) {
          if (!this.topicMap.has(tag)) {
            this.topicMap.set(tag, []);
          }
          if (!this.topicMap.get(tag).includes(docId)) {
            this.topicMap.get(tag).push(docId);
          }
        }
      }

      console.log(
        `  ✓ ${relativePath} (${tokens.length} tokens, hash: ${hash.slice(0, 8)})`,
      );
    } catch (err) {
      console.error(`  ✗ Error processing ${relativePath}: ${err.message}`);
    }
  }

  /**
   * Recursively walk Markdown files
   */
  async walkMarkdownFiles(dir) {
    try {
      const entries = await fs.readdir(dir, { withFileTypes: true });

      for (const entry of entries) {
        // Skip hidden and special directories
        if (entry.name.startsWith(".") || entry.name === "node_modules") {
          continue;
        }

        const fullPath = path.join(dir, entry.name);
        const relativePath = path.relative(this.repoPath, fullPath);

        if (entry.isDirectory()) {
          await this.walkMarkdownFiles(fullPath);
        } else if (entry.name.endsWith(".md")) {
          await this.processFile(fullPath, relativePath);
        }
      }
    } catch (err) {
      if (err.code !== "ENOENT") {
        console.error(`  ✗ Error walking ${dir}: ${err.message}`);
      }
    }
  }

  /**
   * Write indexes to files (deterministically sorted)
   */
  async writeIndexes() {
    try {
      // Convert Map to sorted JSON
      const searchIndexObj = Object.fromEntries(
        [...this.searchIndex.entries()].sort((a, b) =>
          a[0].localeCompare(b[0]),
        ),
      );

      const entityGraphObj = Object.fromEntries(
        [...this.entityGraph.entries()].sort((a, b) =>
          a[0].localeCompare(b[0]),
        ),
      );

      const topicMapObj = Object.fromEntries(
        [...this.topicMap.entries()].sort((a, b) => a[0].localeCompare(b[0])),
      );

      // Write with formatting
      const options = { spaces: 2 };

      await fs.writeFile(
        path.join(this.indexPath, "search-index.json"),
        JSON.stringify(searchIndexObj, null, 2),
      );

      await fs.writeFile(
        path.join(this.indexPath, "entities.json"),
        JSON.stringify(entityGraphObj, null, 2),
      );

      await fs.writeFile(
        path.join(this.indexPath, "topics.json"),
        JSON.stringify(topicMapObj, null, 2),
      );

      console.log(`\n✓ Indexes written to ${this.indexPath}`);
      console.log(`  - search-index.json: ${this.searchIndex.size} tokens`);
      console.log(`  - entities.json: ${this.entityGraph.size} entities`);
      console.log(`  - topics.json: ${this.topicMap.size} topics`);
    } catch (err) {
      console.error(`✗ Failed to write indexes: ${err.message}`);
      process.exit(1);
    }
  }

  /**
   * Run the index builder
   */
  async build() {
    console.log(`\n🤖 LAMA Index Builder v${VERSION}`);
    console.log(`📁 Scanning: ${this.repoPath}\n`);

    const startTime = Date.now();

    await this.init();
    await this.walkMarkdownFiles(this.repoPath);
    await this.writeIndexes();

    const duration = ((Date.now() - startTime) / 1000).toFixed(2);
    console.log(`\n✅ Complete in ${duration}s\n`);
  }
}

// CLI Entry Point
async function main() {
  const args = process.argv.slice(2);
  const options = {
    repoPath: "./",
    watch: args.includes("--watch"),
  };

  if (args.includes("--help")) {
    console.log(`
LAMA Index Builder

Usage:
  node tools/index-builder.js [options]

Options:
  --watch              Watch for changes and rebuild
  --repo-path PATH     Repository path (default: ./)
  --help               Show this help message
    `);
    process.exit(0);
  }

  const builder = new IndexBuilder(options);
  await builder.build();
}

main().catch((err) => {
  console.error("Fatal error:", err);
  process.exit(1);
});

export { IndexBuilder };
