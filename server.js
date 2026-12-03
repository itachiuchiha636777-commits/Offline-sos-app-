const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const PORT = process.env.PORT || 3000;
const DB_FILE = path.join(__dirname, "contacts.json");

// अगर फाइल नहीं है तो अपने आप बनाना
if (!fs.existsSync(DB_FILE)) {
  fs.writeFileSync(
    DB_FILE,
    JSON.stringify(
      {
        pinHash: crypto.createHash("sha256").update("1234").digest("hex"),
        contacts: ["", "", ""],
        alerts: [],
      },
      null,
      2
    )
  );
}

const server = http.createServer((req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");

  if (req.method === "OPTIONS") {
    res.writeHead(204);
    return res.end();
  }

  // होमपेज पर index.html दिखाना
  if (req.method === "GET" && req.url === "/") {
    const htmlPath = path.join(__dirname, "index.html");
    if (fs.existsSync(htmlPath)) {
      res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
      return res.end(fs.readFileSync(htmlPath));
    }
  }

  res.setHeader("Content-Type", "application/json");
  const db = JSON.parse(fs.readFileSync(DB_FILE, "utf8"));

  // 1. नंबर देखना (GET /contacts)
  if (req.method === "GET" && req.url === "/contacts") {
    res.writeHead(200);
    return res.end(JSON.stringify({ contacts: db.contacts }));
  }

  // 2. नंबर सेव/अपडेट करना (PUT /contacts)
  if (req.method === "PUT" && req.url === "/contacts") {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const { pin, contacts } = JSON.parse(body || "{}");
      const inputHash = crypto
        .createHash("sha256")
        .update(pin || "1234")
        .digest("hex");
      if (inputHash !== db.pinHash) {
        res.writeHead(401);
        return res.end(JSON.stringify({ error: "गलत सुरक्षा PIN!" }));
      }
      db.contacts = contacts;
      fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
      res.writeHead(200);
      res.end(
        JSON.stringify({ message: "नंबर सेव हो गए!", contacts: db.contacts })
      );
    });
    return;
  }

  // 3. SOS ट्रिगर करना (POST /send-sos)
  if (req.method === "POST" && req.url === "/send-sos") {
    let body = "";
    req.on("data", (chunk) => (body += chunk));
    req.on("end", () => {
      const { lat, lon } = JSON.parse(body || "{}");

      //const mapLink = `https://google.com{lat || '26.2389'},${
      // lon || "73.0243"
      //  }`;
      //const mapLink =
      // "https://google.com" + (lat || "26.2389") + "," + (lon || "73.0243");
      // Sahi code:
      const mapLink = `https://www.google.com/maps?q=${lat || "26.2389"},${
        lon || "73.0243"
      }`;

      const alertData = {
        id: Date.now(),
        time: new Date().toLocaleString(),
        message: `🆘 HELP ME! Location: ${mapLink}`,
        sentTo: db.contacts.filter((n) => n !== ""),
      };
      db.alerts.push(alertData);
      fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2));
      res.writeHead(201);
      res.end(JSON.stringify({ alert: "SOS ACTIVATED!", data: alertData }));
    });
    return;
  }

  // 4. सारे अलर्ट देखना (GET /active-alerts)
  if (req.method === "GET" && req.url === "/active-alerts") {
    res.writeHead(200);
    return res.end(JSON.stringify({ alerts: db.alerts }));
  }

  res.writeHead(404);
  res.end(JSON.stringify({ error: "Route not found" }));
});

server.listen(PORT, () =>
  console.log(`🚨 Pure Node SOS Server running on port ${PORT}`)
);
