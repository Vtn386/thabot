const express = require("express");
const noblox = require("noblox.js");

const app = express();
app.use(express.json());

const COOKIE = process.env.ROBLOX_COOKIE;
const API_SIFRE = process.env.API_SIFRE;

async function girisYap() {
  try {
    const kullanici = await noblox.setCookie(COOKIE);
    console.log("BASARILI: Giris yapildi ->", kullanici.UserName);
  } catch (err) {
    console.error("HATA: Cookie gecersiz veya suresi dolmus ->", err);
  }
}

girisYap();

app.post("/setrank", async (req, res) => {
  const { sifre, groupId, userId, rank } = req.body;

  if (!API_SIFRE || sifre !== API_SIFRE) {
    return res.status(401).json({ basarili: false, mesaj: "Sifre yanlis." });
  }

  if (!groupId || !userId || typeof rank !== "number") {
    return res.status(400).json({ basarili: false, mesaj: "Eksik veya hatali veri." });
  }

  try {
    await noblox.setRank(Number(groupId), Number(userId), Number(rank));
    console.log(`RUTBE VERILDI: Grup ${groupId} | Kullanici ${userId} | Rank ${rank}`);
    return res.json({ basarili: true, mesaj: "Rutbe guncellendi." });
  } catch (err) {
    console.error("RUTBE HATASI:", err);
    return res.status(500).json({ basarili: false, mesaj: err.message });
  }
});

app.get("/", (req, res) => {
  res.send("Render Rank API aktif.");
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log("Sunucu portta calisiyor:", PORT);
});
