import "dotenv/config";

export const config = {
  googleKey: process.env.GEMINI_API_KEY,
  serperKey: process.env.SERPER_API_KEY,
  geminiUrl: `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent`
};