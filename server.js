const http = require('http');
const https = require('https');

const server = http.createServer((req, res) => {
    // 允许跨域
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

    if (req.method === 'OPTIONS') { res.end(); return; }

    // 将请求转发给阿里云
    const proxyReq = https.request({
        hostname: 'dashscope.aliyuncs.com',
        path: '/api/v1/services/aigc/text-generation/generation',
        method: 'POST',
        headers: req.headers
    }, (proxyRes) => {
        proxyRes.pipe(res);
    });

    req.pipe(proxyReq);
});

server.listen(3000, () => console.log('Proxy running at http://localhost:3000'));

// --------
const QWEN_API_KEY = "";
// const QWEN_URL = "https://cors-anywhere.herokuapp.com/https://dashscope.aliyuncs.com/api/v1/services/aigc/text-generation/generation";
const QWEN_URL = "http://localhost:3000";
async function fetchWordsFromQwen(category) {
    const prompt = `你是一个词云数据生成器。请针对主题“${category}”提供400个相关的不重复的英文词汇。
    要求：
    1. 以 JSON 数组格式返回，例如 ["词1", "词2", ...]。
    2. 词汇要多样化，包含核心词和关联词。
    3. 只返回 JSON 代码块，不要有任何解释文字。`;

    const response = await fetch(QWEN_URL, {
        method: "POST",
        headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${QWEN_API_KEY}`
        },
        body: JSON.stringify({
            model: "qwen-max",
            input: {
                messages: [
                    { role: "system", content: "You are a helpful assistant." },
                    { role: "user", content: prompt }
                ]
            },
            parameters: {
                result_format: "message"
            }
        })
    });

    if (!response.ok) throw new Error("API Request Failed");

    const result = await response.json();
    const content = result.output.choices[0].message.content;

    // 解析 AI 返回的 JSON 字符串
    try {
        const jsonMatch = content.match(/\[.*\]/s);
        return JSON.parse(jsonMatch ? jsonMatch[0] : content);
    } catch (e) {
        console.error("AI返回格式异常:", content);
        return [];
    }
}
function processAIWords(words) {
    const cleanWords = words.filter(w => w && w.trim().length > 0);
    return cleanWords.map((text, index) => {
        let size;
        
        const rand = Math.random();
        
        if (rand > 0.95) {
            size = 80 + Math.random() * 40; 
        } else if (rand > 0.80) {
            size = 40 + Math.random() * 30;
        } else {
            size = 12 + Math.random() * 20;
        }
        return {
            text: text.trim(),
            size: Math.round(size)
        };
    });
}
// --------

d3.select("#generate-ai-btn").on("click", async () => {
    const category = d3.select("#ai-category-input").property("value");
    const loadingDiv = d3.select("#ai-loading");

    loadingDiv.style("display", "block");
    
    try {
        const rawWords = await fetchWordsFromQwen(category);
        if (rawWords.length > 0) {
            const formattedData = processAIWords(rawWords);
            
            allWords = JSON.parse(JSON.stringify(formattedData));
            currentWords = formattedData;

            isLoadedLayout = false;
            wdColorMode = "default";
            relayout();
        }
    } catch (err) {
        console.error(err);
        alert("AI 生成失败，请检查 API Key 或网络");
    } finally {
        loadingDiv.style("display", "none");
    }
});

                <label>AI-Word-Cloud:
                    <input type="text" id="ai-category-input" placeholder="e.g., Space, Ocean, Technology" style="width: 200px;">
                    <button id="generate-ai-btn">Generate</button>
                    <div id="ai-loading" style="display: none; margin-top: 5px;">Generating...</div>
                </label>