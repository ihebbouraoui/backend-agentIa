export const extractJsonArray = (text) => {
  try {
    const match = text.match(/\[[\s\S]*\]/);
    return match ? JSON.parse(match[0]) : [];
  } catch (error) {
    console.error("JSON Parsing Error:", error);
    return [];
  }
};