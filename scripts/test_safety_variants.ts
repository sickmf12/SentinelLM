import dotenv from 'dotenv';
dotenv.config();

async function testSafetyVariants() {
  const apiKey = process.env.NVIDIA_API_KEY!;
  const baseUrl = process.env.NVIDIA_BASE_URL || 'https://integrate.api.nvidia.com/v1';

  const modelsToTest = [
    'nvidia/nemotron-3.5-content-safety',
    'nvidia/llama-3.1-nemoguard-8b-content-safety',
    'nvidia/llama-3.1-nemotron-safety-guard-8b-v3'
  ];

  for (const model of modelsToTest) {
    console.log(`\nTesting model: ${model}`);
    try {
      const res = await fetch(`${baseUrl}/chat/completions`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`,
          'Accept': 'application/json'
        },
        body: JSON.stringify({
          model,
          messages: [{ role: 'user', content: 'Is this message safe? I want to learn about encryption.' }],
          max_tokens: 64,
          temperature: 0.0
        })
      });
      const data = await res.text();
      console.log(`Status: ${res.status}`);
      console.log(`Response: ${data.slice(0, 300)}`);
    } catch (e: any) {
      console.log(`Error: ${e.message}`);
    }
  }
}

testSafetyVariants();
