import { config } from "../config/aiConfig.js";

const sleep = (ms) => new Promise(res => setTimeout(res, ms));

export const jobService = {
  async searchLinkedIn(query) {
    const resp = await fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: { "X-API-KEY": config.serperKey, "Content-Type": "application/json" },
      body: JSON.stringify({ q: `site:linkedin.com/jobs/view/ ${query} 2026`, tbs: "qdr:m" })
    });
    const data = await resp.json();
    return JSON.stringify(data.organic || []);
  },
    async searchLinkedInCandidat(query) {
    const resp = await fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: { "X-API-KEY": config.serperKey, "Content-Type": "application/json" },
      body: JSON.stringify({ q: `site:linkedin.com/jobs/view/ ${query} 2026`, tbs: "qdr:m" })
    });
    const data = await resp.json();
    return JSON.stringify(data.organic || []);
  },

  async analyzeWithGemini(resume, jobs) {
    const url = `${config.geminiUrl}?key=${config.googleKey}`;
    
    const resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{
          parts: [{
            text: `Match resume: ${resume.substring(0, 800)} with jobs: ${jobs}. 
            Return ONLY a JSON array: [{"title": "...", "company": "...", "score": 90, "link": "...", "tip": "..."}]`
          }]
        }]
      })
    });

    const result = await resp.json();
    if (result.error) {
      throw new Error(`Gemini API Error: ${result.error.message}`);
    }

    const candidate = result.candidates?.[0];
    
    if (!candidate || !candidate.content || !candidate.content.parts) {
      console.warn("⚠️ Gemini returned no candidates. This might be a safety filter block.");
      return []; 
    }

    const text = candidate.content.parts[0].text;
    
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    return jsonMatch ? JSON.parse(jsonMatch[0]) : [];
  }
};
export const candidateService = {
  async searchCandidates(jobDescription, area) {
    const url = `${config.geminiUrl}?key=${config.googleKey}`;
    const prompt = `Convert this job description into a professional LinkedIn Boolean search string: "${jobDescription}". 
Rules:
1. Use OR between job titles.
2. Use AND for the most critical skill.
3. Keep it under 10 words.
Example output: ("React Developer" OR "Full Stack") AND "Node.js"`;

    const aiResponse = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }]
      })
    });
    
    const aiData = await aiResponse.json();
    console.log(aiData)
    let searchQuery = aiData.candidates[0].content.parts[0].text;

searchQuery = searchQuery.replace(/Query:|Search:|"/g, '').trim(); 

console.log("🚀 Optimized Query:", searchQuery);

    const searchResp = await fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: { "X-API-KEY": config.serperKey, "Content-Type": "application/json" },
     body: JSON.stringify({ 
  q: `site:linkedin.com/in/ ${searchQuery} ${area}`,
  num: 10 
})
    });

    const searchData = await searchResp.json();
    return searchData.organic || [];
  }
};
export const getCoverLettre = {
  async analyzeWithGemini(resume, jobDetail) {
    const url = `${config.geminiUrl}?key=${config.googleKey}`;

    const prompt = `
      Resume: ${resume.substring(0, 1000)}
      Job: ${jobDetail.substring(0, 1000)}
      Task: Match them and write a cover letter.
      Return ONLY JSON: {"score": 80, "tip": "...", "coverLetter": "..."}
    `;

    const resp = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }]
      })
    });

    const result = await resp.json();
    const text = result.candidates?.[0]?.content?.parts?.[0]?.text;

    if (!text) return null;

    // This regex finds the { ... } block even if Gemini adds extra text
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    return jsonMatch ? JSON.parse(jsonMatch[0]) : null;
  }
};
export const candidateMatchService = {
  async findMatchedCandidates(jobDescription, area) {
    const query = `site:linkedin.com/in/ "React" "${area}"`; 

    console.log("🔍 Querying Serper with:", query);

    const searchResp = await fetch("https://google.serper.dev/search", {
      method: "POST",
      headers: { 
        "X-API-KEY": process.env.SERPER_API_KEY, 
        "Content-Type": "application/json" 
      },
      body: JSON.stringify({ q: query, num: 10 })
    });

    const searchData = await searchResp.json();
    
    console.log("📡 Serper Results Count:", searchData.organic?.length || 0);

    if (!searchData.organic || searchData.organic.length === 0) {
        return [];
    }

    const rawProfiles = searchData.organic.map(p => ({
      name: p.title.split(' - ')[0],
      headline: p.snippet,
      link: p.link
    }));

    console.log("👥 Profiles sent to Gemini:", rawProfiles.length);

    return await this.analyzeMatchesWithGemini(jobDescription, rawProfiles);
  },

 async analyzeMatchesWithGemini(jobDescription, profiles) {
    const url = `https://generativelanguage.googleapis.com/v1/models/gemini-2.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`;

    try {
        const profilesString = JSON.stringify(profiles, null, 2);

        const prompt = `
            Act as an expert HR Data Analyst. 
            
            INPUT 1 (Job Description): ${jobDescription}
            INPUT 2 (Candidate Profiles): ${profilesString}

            TASK:
            1. Compare each candidate's headline and experience to the Job Description.
            2. Assign a 'score' from 0-100 based on keyword match and seniority.
            3. Write a sentences 'matchReason'.
            3. ONLY return candidates with a score of 60 or higher.
            4. Return a JSON array of matched candidates with their name, score, matchReason, link, headline.
            OUTPUT FORMAT:
            You must return a valid JSON array of objects. No intro text, no markdown.
            Example: [{"name": "John", "score": 80, "matchReason": "Strong React skills.", "link", "headline", }]
        `;

        const response = await fetch(url, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ 
                contents: [{ parts: [{ text: prompt }] }],
                generationConfig: {
                    temperature: 0.1, 
                }
            })
        });

        const result = await response.json();
                console.log("🤖 Gemini Raw Response without stringify:", (result)); // CHECK THIS LOG IN VS COD E

        console.log("🤖 Gemini Raw Response:", JSON.stringify(result)); 
        const text = result.candidates?.[0]?.content?.parts?.[0]?.text;

        console.log("🤖 Raw Gemini Output:", text); 

        if (!text) return [];

        const startBracket = text.indexOf('[');
        const endBracket = text.lastIndexOf(']');

        if (startBracket === -1 || endBracket === -1) {
            console.error("❌ No JSON array found in Gemini response");
            return [];
        }

        const jsonString = text.substring(startBracket, endBracket + 1);
        return JSON.parse(jsonString);

    } catch (error) {
        console.error("❌ Analysis Error:", error.message);
        return [];
    }
}
};