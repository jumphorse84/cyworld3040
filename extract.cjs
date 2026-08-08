const fs = require('fs');
const transcriptPath = 'C:\\Users\\jumph\\.gemini\\antigravity\\brain\\b2e1b39a-de07-4806-b912-cb933224ba4a\\.system_generated\\logs\\transcript_full.jsonl';
const transcript = fs.readFileSync(transcriptPath, 'utf8').trim().split('\n');

const results = [];
for (const line of transcript) {
  if (line.includes('isMobile')) {
    results.push(line);
  }
}

fs.writeFileSync('C:\\Users\\jumph\\Desktop\\싸이월드\\mobile_code.jsonl', results.join('\n'));
console.log('Saved to mobile_code.jsonl');
