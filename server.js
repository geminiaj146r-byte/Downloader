const express = require("express");
const { execFile } = require("child_process");
const path = require("path");
const fs = require("fs");
const crypto = require("crypto");

const app = express();
const PORT = process.env.PORT || 3000;
const DOWNLOAD_DIR = path.join(__dirname, "downloads");

if (!fs.existsSync(DOWNLOAD_DIR)) {
  fs.mkdirSync(DOWNLOAD_DIR, { recursive: true });
}

app.use(express.json());

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.post("/download", (req, res) => {
  const rawUrl = (req.body && req.body.url ? req.body.url : "").trim();

  let parsedUrl;
  try {
    parsedUrl = new URL(rawUrl);
    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
      return res.status(400).json({ error: "Sahi HTTP/HTTPS link darj karein." });
    }
  } catch {
    return res.status(400).json({ error: "Invalid URL." });
  }

  const fileId = crypto.randomUUID();
  const outputTemplate = path.join(DOWNLOAD_DIR, `${fileId}.%(ext)s`);

  const args = [
    "-f",
    "bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best",
    "--no-playlist",
    "--no-simulate",
    "--print",
    "after_move:filepath",
    "-o",
    outputTemplate,
    parsedUrl.href,
  ];

  execFile("yt-dlp", args, (error, stdout, stderr) => {
    if (error) {
      return res.status(500).json({
        error: "Video download nahi ho saki. Check karein ke link sahi hai aur server par yt-dlp install hai.",
      });
    }

    const lines = stdout.trim().split(/\r?\n/).filter(Boolean);
    const filePath = lines[lines.length - 1];

    if (!filePath || !fs.existsSync(filePath)) {
      return res.status(500).json({ error: "Downloaded file nahi mili." });
    }

    res.download(filePath, (downloadErr) => {
      fs.unlink(filePath, () => {});
      if (downloadErr && !res.headersSent) {
        res.status(500).json({ error: "File bhejne mein masla aaya." });
      }
    });
  });
});

app.listen(PORT, () => {
  console.log(`Server chal raha hai: http://localhost:${PORT}`);
});
