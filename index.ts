#!/usr/bin/env ts-node
import fs from "fs";
import path from "path";
import OpenAI from "openai";
import 'dotenv/config'; // this automatically loads .env


const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

/** Recursively translate all string values in a JSON object */
async function translateObject(obj: any, targetLang: string): Promise<any> {
  if (typeof obj === "string") {
    return await translateText(obj, targetLang);
  }

  if (Array.isArray(obj)) {
    return Promise.all(obj.map(item => translateObject(item, targetLang)));
  }

  if (typeof obj === "object" && obj !== null) {
    const result: Record<string, any> = {};
    for (const key of Object.keys(obj)) {
      result[key] = await translateObject(obj[key], targetLang);
    }
    return result;
  }

  return obj; // numbers, booleans, null
}

/** Translate a single string using OpenAI */
async function translateText(text: string, target: string): Promise<string> {
  const response = await client.chat.completions.create({
    model: "gpt-4.1-mini",
    messages: [
      {
        role: "system",
        content: `Translate this text to ${target}. Return only the translated text.`
      },
      {
        role: "user",
        content: text
      }
    ],
    temperature: 0,
  });

  return response.choices[0].message.content?.trim() ?? text;
}

async function main() {
  const inputPath = process.argv[2];
  const targetLang = process.argv[3];

  if (!inputPath || !targetLang) {
    console.error("Usage: ts-node translate.ts <input.json> <targetLang>");
    process.exit(1);
  }

  const absInputPath = path.resolve(inputPath);

  const jsonData = JSON.parse(fs.readFileSync(absInputPath, "utf-8"));
  console.log(`Translating '${absInputPath}' to '${targetLang}'...`);

  const translatedJson = await translateObject(jsonData, targetLang);

  const outputPath = absInputPath.replace(
    /\/([a-z]{2})\.json$/i,
    `/${targetLang}.json`
  );

  fs.writeFileSync(outputPath, JSON.stringify(translatedJson, null, 2), "utf-8");
  console.log(`✔ Translation saved to ${outputPath}`);
}

main().catch(err => {
  console.error("Translation failed:", err);
});
