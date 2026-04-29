import express from "express";
import cors from "cors";
import multer from "multer";
import "dotenv/config";
import { jobService , candidateService , recruiterSearchService , getCoverLettre , candidateMatchService } from "./services/jobService.js";
import pdf from 'pdf-parse-fork';
const app = express();
const upload = multer({ storage: multer.memoryStorage() }); 

app.use(cors());
app.use(express.json());
0
app.post("/api/hunt", upload.single("resume"), async (req, res) => {
  try {
    if (!req.file || !req.body.countries) {
      return res.status(400).json({ error: "Missing resume file or countries" });
    }

    const pdfData = await pdf(req.file.buffer);
    const resumeText = pdfData.text;

    const countries = JSON.parse(req.body.countries);

    const globalResults = {};

    for (const country of countries) {
      console.log(`🔎 Hunting in ${country}...`);
      
      const rawJobs = await jobService.searchLinkedIn(`software developer in ${country}`);
      const analyzed = await jobService.analyzeWithGemini(resumeText, rawJobs);
      
      globalResults[country] = analyzed;

      if (countries.indexOf(country) !== countries.length - 1) {
        await new Promise(r => setTimeout(r, 15000));
      }
    }

    res.json({ success: true, data: globalResults });

  } catch (error) {
    console.error("❌ Server Error:", error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});
app.post("/api/coverlettre", upload.single("resume"), async (req, res) => {
  try {
    if (!req.file || !req.body.jobDetails) {
      return res.status(400).json({ error: "Missing resume file or job details" });
    }

    const pdfData = await pdf(req.file.buffer);
    const resumeText = pdfData.text;
    
    const jobDetails = req.body.jobDetails;

    console.log("✍️ Generating tailored cover letter...");

    const analyzed = await getCoverLettre.analyzeWithGemini(resumeText, jobDetails);
    
    if (!analyzed) {
        return res.status(500).json({ success: false, error: "AI failed to generate data" });
    }

    res.json({ 
      success: true, 
      data: analyzed 
    });

  } catch (error) {
    console.error("❌ Server Error:", error.message);
    res.status(500).json({ success: false, error: error.message });
  }
});
app.post("/api/find-candidates", async (req, res) => {
  try {
    const { description, area } = req.body;

    if (!description || !area) {
      return res.status(400).json({ error: "Description and Area are required" });
    }

    console.log(`👥 Searching for candidates in ${area}...`);
    const candidates = await candidateService.searchCandidates(description, area);
    
    res.json({ success: true, data: candidates });
  } catch (error) {
    console.error("Candidate Search Error:", error);
    res.status(500).json({ success: false, error: error.message });
  }
});
app.post("/api/match-candidates", async (req, res) => {
  try {
    const { jobDescription, area } = req.body;

    if (!jobDescription || !area) {
      return res.status(400).json({ success: false, error: "Description and Area required" });
    }

    console.log("🕵️ Agent is matching candidates...");
    const matchedResults = await candidateMatchService.findMatchedCandidates(jobDescription, area);

    res.json({
      success: true,
      data: matchedResults
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

app.listen(3001, () => console.log("🚀 Backend running on port 3001"));