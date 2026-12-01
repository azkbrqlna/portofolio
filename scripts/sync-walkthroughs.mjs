import fs from "fs";
import path from "path";
import os from "os";
import { execSync } from "child_process";

const OTW_OUTPUT_PATH = "src/app/data/walkthroughs.json";
const HMV_OUTPUT_PATH = "src/app/data/hackmyvm.json";

function normalizeWalkthroughContent(content) {
  if (!content) return "";
  const wtMatch = content.match(/###\s*Walkthrough\b([\s\S]*?)(?=(?:\r?\n)\s*---|\r?\n###\s*Credentials|$)/i);
  if (!wtMatch) return content;

  const originalSection = wtMatch[1];
  let currentStep = 1;
  let inCodeBlock = false;
  const lines = originalSection.split("\n");
  const normalizedLines = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (line.trim().startsWith("```")) {
      inCodeBlock = !inCodeBlock;
      normalizedLines.push(line);
      continue;
    }
    if (inCodeBlock) {
      normalizedLines.push(line);
      continue;
    }

    const numMatch = line.match(/^(\d+)\.\s+/);
    if (numMatch) {
      const stepNum = parseInt(numMatch[1], 10);
      currentStep = stepNum + 1;
      normalizedLines.push(line);
      continue;
    }

    if (/^[-*]\s+/.test(line)) {
      const prevNonEmpty = normalizedLines.slice().reverse().find((l) => l.trim().length > 0);
      const isSubBullet =
        prevNonEmpty &&
        (prevNonEmpty.trim().endsWith(":") || /^\s+[-*]\s+/.test(prevNonEmpty));

      if (isSubBullet) {
        normalizedLines.push("  " + line);
      } else {
        normalizedLines.push(line.replace(/^[-*]\s+/, `${currentStep}.  `));
        currentStep++;
      }
      continue;
    }

    normalizedLines.push(line);
  }

  return content.replace(originalSection, normalizedLines.join("\n"));
}

function parseOverTheWireWalkthrough(relPath, text) {
  const normalizedPath = relPath.replace(/\\/g, "/");
  const parts = normalizedPath.split("/");
  const category = parts[0];
  const categoryLower = category.toLowerCase();

  const fromMatch = normalizedPath.match(/(\d+)\s*(?:-|to)/i);
  const levelFrom = fromMatch ? parseInt(fromMatch[1], 10) : 0;
  const toMatch = normalizedPath.match(/to[\s-]+[a-zA-Z]*(\d+)/i);
  const levelTo = toMatch ? parseInt(toMatch[1], 10) : levelFrom + 1;

  const titleMatch = text.match(/^#\s+(.+)$/m);
  const title = titleMatch ? titleMatch[1].trim() : `${category} Level ${levelFrom} → Level ${levelTo}`;

  let challengeUrl = "";
  const urlMatch = text.match(/\*\*URL:\s*([^\*\n\r]+)\*\*/i) || text.match(/URL:\s*(https?:\/\/[^\s\*\)\<]+)/i);
  if (urlMatch) {
    challengeUrl = urlMatch[1].trim();
  } else if (categoryLower === "natas") {
    challengeUrl = `http://natas${levelFrom}.natas.labs.overthewire.org/`;
  } else if (categoryLower === "bandit") {
    challengeUrl = `https://overthewire.org/wargames/bandit/bandit${levelFrom}.html`;
  }

  const userMatch = text.match(/\*\*Username:\*\*\s*`?([^`\*\n\r]+)`?/i) || text.match(/username:\s*`?([^`\*\n\r]+)`?/i);
  const username = userMatch ? userMatch[1].trim() : `${categoryLower}${levelFrom}`;

  const passMatch = text.match(/\*\*Password:\*\*\s*`?([^`\*\n\r]+)`?/i) || text.match(/password:\s*`?([^`\*\n\r]+)`?/i);
  let password = passMatch ? passMatch[1].trim() : null;
  if (!password && levelFrom === 0) {
    password = `${categoryLower}0`;
  }

  let normalizedMarkdown = text.replace(
    /!\[(.*?)\]\(images\/([^\)]+)\)/g,
    `![$1](https://raw.githubusercontent.com/azkbrqlna/OverTheWire-Walkthrough/main/${category}/images/$2)`
  );
  normalizedMarkdown = normalizeWalkthroughContent(normalizedMarkdown);

  const encodedPath = parts.map(encodeURIComponent).join("/");

  return {
    id: `${categoryLower}-${levelFrom}`,
    slug: `${categoryLower}${levelFrom}-to-${categoryLower}${levelTo}`,
    title,
    series: "OverTheWire",
    category,
    levelFrom,
    levelTo,
    challengeUrl,
    username,
    password,
    sourceFile: normalizedPath,
    githubUrl: `https://github.com/azkbrqlna/OverTheWire-Walkthrough/blob/main/${encodedPath}`,
    content: normalizedMarkdown,
  };
}

function rewriteHackMyVmImages(text, dirPath) {
  const encodedDir = dirPath
    .split("/")
    .filter(Boolean)
    .map(encodeURIComponent)
    .join("/");
  const baseRawUrl = encodedDir
    ? `https://raw.githubusercontent.com/azkbrqlna/Hackmyvm-Walkthrough/main/${encodedDir}`
    : `https://raw.githubusercontent.com/azkbrqlna/Hackmyvm-Walkthrough/main`;

  const toRawUrl = (src) => {
    const cleanSrc = src.trim().replace(/^\.\//, "");
    if (/^https?:\/\//i.test(cleanSrc) || cleanSrc.startsWith("/")) {
      return cleanSrc;
    }
    const encodedSrc = cleanSrc.split("/").map(encodeURIComponent).join("/");
    return `${baseRawUrl}/${encodedSrc}`;
  };

  // Convert HTML <img ...> tags to markdown images so ImageLightbox renders them
  let result = text.replace(/<img\b[^>]*>/gi, (tag) => {
    const srcMatch = tag.match(/\bsrc=["']([^"']+)["']/i);
    if (!srcMatch) return tag;
    const altMatch = tag.match(/\balt=["']([^"']*)["']/i);
    const alt = altMatch ? altMatch[1] : "";
    return `![${alt}](${toRawUrl(srcMatch[1])})`;
  });

  // Rewrite relative markdown image paths ![alt](path)
  result = result.replace(/!\[(.*?)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, (full, alt, src) => {
    return `![${alt}](${toRawUrl(src)})`;
  });

  return result;
}

function extractHackMyVmMetadata(text, fallbackMachine) {
  const getTableField = (keys) => {
    const pattern = new RegExp(`^\\|\\s*(?:${keys.join("|")})\\s*\\|\\s*([^|\\r\\n]+?)\\s*\\|`, "im");
    const match = text.match(pattern);
    return match ? match[1].trim() : "";
  };

  const titleMatch = text.match(/^#\s+(.+)$/m);
  const title = titleMatch ? titleMatch[1].trim() : `HackMyVM: ${fallbackMachine}`;

  const machine = getTableField(["Machine", "Mesin"]) || fallbackMachine;
  const difficulty = getTableField(["Difficulty", "Kesulitan"]) || "General";
  const services = getTableField(["Services", "Layanan"]).replace(/`/g, "");
  const vulnerability = getTableField(["Vulnerability", "Kerentanan"]).replace(/`/g, "");
  const date = getTableField(["Date", "Tanggal"]);

  // Extract first summary paragraph after leading metadata table
  const withoutTitleAndTable = text
    .replace(/^#\s+[^\r\n]+(?:\r?\n)+/, "")
    .replace(/^(?:\|[^\r\n]+\|\r?\n)+(?:\r?\n)*/m, "")
    .trim();
  const firstParaLine = withoutTitleAndTable
    .split(/\r?\n\r?\n/)
    .map((p) => p.trim())
    .find((p) => p && !p.startsWith("#") && !p.startsWith("```") && !p.startsWith("<img") && !p.startsWith("![") && !p.startsWith("|"));

  const summary = firstParaLine
    ? firstParaLine.replace(/`([^`]+)`/g, "$1").replace(/\*\*([^*]+)\*\*/g, "$1").slice(0, 220)
    : `Boot2Root walkthrough for ${machine} (${difficulty}) on HackMyVM.`;

  return { title, machine, difficulty, services, vulnerability, date, summary };
}

function buildHackMyVmEntries(files) {
  // Group markdown files by machine folder (e.g. "baby")
  const byMachineDir = new Map();

  for (const { path: rawPath, text } of files) {
    const normalizedPath = rawPath.replace(/\\/g, "/");
    const parts = normalizedPath.split("/");
    const fileName = parts[parts.length - 1];
    const dirPath = parts.slice(0, -1).join("/");
    const groupKey = (dirPath || fileName.replace(/\.md$/i, "")).toLowerCase();
    const machineFolder = parts[parts.length - 2] || fileName.replace(/\.md$/i, "");

    const isIdVariant = /(?:^|[-_])id\.md$/i.test(fileName);
    const rewrittenContent = rewriteHackMyVmImages(text, dirPath);
    const encodedPath = parts.map(encodeURIComponent).join("/");
    const githubUrl = `https://github.com/azkbrqlna/Hackmyvm-Walkthrough/blob/main/${encodedPath}`;
    const fallbackName = machineFolder
      .replace(/[-_]+/g, " ")
      .replace(/\b\w/g, (c) => c.toUpperCase());
    const meta = extractHackMyVmMetadata(rewrittenContent, fallbackName);

    if (!byMachineDir.has(groupKey)) {
      byMachineDir.set(groupKey, { en: null, id: null, machineFolder });
    }
    const bucket = byMachineDir.get(groupKey);
    const payload = { ...meta, githubUrl, content: rewrittenContent, sourceFile: normalizedPath };

    if (isIdVariant) {
      bucket.id = payload;
    } else {
      bucket.en = payload;
    }
  }

  const entries = [];
  for (const { en, id, machineFolder } of byMachineDir.values()) {
    const primary = en || id;
    if (!primary) continue;

    const slug = machineFolder.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    entries.push({
      id: `hackmyvm-${slug}`,
      slug,
      machine: primary.machine,
      title: primary.title,
      titleId: id?.title || null,
      series: "HackMyVM",
      difficulty: primary.difficulty,
      services: primary.services,
      servicesId: id?.services || null,
      vulnerability: primary.vulnerability,
      vulnerabilityId: id?.vulnerability || null,
      date: primary.date,
      summary: primary.summary,
      summaryId: id?.summary || null,
      sourceFile: primary.sourceFile,
      githubUrl: primary.githubUrl,
      githubUrlId: id?.githubUrl || null,
      content: primary.content,
      contentId: id?.content || null,
    });
  }

  // Sort newest date first, then machine name alphabetically
  entries.sort((a, b) => {
    if (a.date && b.date && a.date !== b.date) {
      return b.date.localeCompare(a.date);
    }
    return a.machine.localeCompare(b.machine);
  });

  return entries;
}

async function fetchRepoArchiveFiles(repoSlug) {
  console.log(`[${repoSlug}] Fetching repository archive via curl/tar fallback...`);
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "sync-repo-"));
  try {
    const isWindows = process.platform === "win32";
    const curlCmd = isWindows ? "curl.exe" : "curl";
    execSync(`${curlCmd} -sL https://github.com/${repoSlug}/archive/refs/heads/main.tar.gz | tar -xz -C "${tmpDir}"`);

    const extractedDirs = fs.readdirSync(tmpDir);
    if (!extractedDirs.length) {
      throw new Error(`Archive extraction returned empty directory for ${repoSlug}`);
    }
    const rootDir = path.join(tmpDir, extractedDirs[0]);

    function getMdFiles(dir) {
      let results = [];
      const list = fs.readdirSync(dir);
      for (const item of list) {
        const full = path.join(dir, item);
        const stat = fs.statSync(full);
        if (stat.isDirectory()) {
          if (item.startsWith(".")) continue;
          results = results.concat(getMdFiles(full));
        } else if (item.endsWith(".md") && item.toLowerCase() !== "readme.md") {
          results.push(path.relative(rootDir, full).replace(/\\/g, "/"));
        }
      }
      return results;
    }

    const mdPaths = getMdFiles(rootDir).filter((p) => p.includes("/"));
    return mdPaths.map((rel) => ({
      path: rel,
      text: fs.readFileSync(path.join(rootDir, rel), "utf-8"),
    }));
  } finally {
    try {
      fs.rmSync(tmpDir, { recursive: true, force: true });
    } catch {}
  }
}

async function fetchRepoApiFiles(repoSlug) {
  console.log(`[${repoSlug}] Fetching repository tree from GitHub API...`);
  const headers = {
    "User-Agent": "Portfolio-Sync-Agent",
    ...(process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : {}),
  };

  const rawTreeRes = await fetch(`https://api.github.com/repos/${repoSlug}/git/trees/main?recursive=1`, {
    headers,
  });

  if (!rawTreeRes.ok) {
    throw new Error(`GitHub API error: ${rawTreeRes.status} ${rawTreeRes.statusText}`);
  }

  const treeData = await rawTreeRes.json();
  const mdFiles = (treeData.tree || []).filter(
    (f) => f.path.endsWith(".md") && !f.path.toLowerCase().endsWith("readme.md") && f.path.includes("/")
  );

  const files = [];
  for (const file of mdFiles) {
    const encodedPath = file.path.split("/").map(encodeURIComponent).join("/");
    const rawUrl = `https://raw.githubusercontent.com/${repoSlug}/main/${encodedPath}`;
    const res = await fetch(rawUrl, { headers });
    if (!res.ok) {
      console.warn(`Failed to fetch ${rawUrl}: ${res.status}`);
      continue;
    }
    files.push({ path: file.path, text: await res.text() });
  }

  return files;
}

async function fetchRepoFiles(repoSlug) {
  try {
    return await fetchRepoApiFiles(repoSlug);
  } catch (apiErr) {
    console.warn(`[${repoSlug}] GitHub API notice (${apiErr.message}). Using repository archive fallback...`);
    return await fetchRepoArchiveFiles(repoSlug);
  }
}

async function syncTarget({ repoSlug, outputPath, transform }) {
  try {
    const files = await fetchRepoFiles(repoSlug);
    const parsed = transform(files);
    fs.writeFileSync(outputPath, JSON.stringify(parsed, null, 2), "utf-8");
    console.log(`Synced ${parsed.length} items from ${repoSlug} into ${outputPath} successfully!`);
  } catch (err) {
    console.warn(`[${repoSlug}] Sync warning:`, err.message);
    if (fs.existsSync(outputPath)) {
      console.warn(`Using existing cached ${outputPath} to continue build.`);
      return;
    }
    throw err;
  }
}

async function syncAllWalkthroughs() {
  await syncTarget({
    repoSlug: "azkbrqlna/OverTheWire-Walkthrough",
    outputPath: OTW_OUTPUT_PATH,
    transform: (files) => {
      const items = files.map((f) => parseOverTheWireWalkthrough(f.path, f.text));
      items.sort((a, b) => {
        if (a.category !== b.category) {
          return a.category.localeCompare(b.category);
        }
        return a.levelFrom - b.levelFrom;
      });
      return items;
    },
  });

  await syncTarget({
    repoSlug: "azkbrqlna/Hackmyvm-Walkthrough",
    outputPath: HMV_OUTPUT_PATH,
    transform: buildHackMyVmEntries,
  });
}

syncAllWalkthroughs().catch((err) => {
  console.error("Sync failed:", err.message);
  process.exit(1);
});
