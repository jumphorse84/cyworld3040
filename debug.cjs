const fs = require('fs');

const transcriptPath = 'C:\\Users\\jumph\\.gemini\\antigravity\\brain\\b2e1b39a-de07-4806-b912-cb933224ba4a\\.system_generated\\logs\\transcript_full.jsonl';
const transcript = fs.readFileSync(transcriptPath, 'utf8').trim().split('\n');

for (const line of transcript) {
  try {
    const entry = JSON.parse(line);
    if (entry.tool_calls) {
      for (const call of entry.tool_calls) {
        if (call.name.includes('replace_file_content') || call.name.includes('write_to_file')) {
          console.log("TOOL:", call.name);
          const argsStr = typeof call.arguments === 'string' ? call.arguments : JSON.stringify(call.arguments);
          try {
            const args = JSON.parse(argsStr);
            console.log("TARGET:", args.TargetFile || args.targetFile);
          } catch(e) {
            console.log("Parse failed for args");
          }
        }
      }
    }
  } catch (e) {}
}
