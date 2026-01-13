// values
let DEFAULT_WIDTH = 1800;
let DEFAULT_HEIGHT = 1200;
let manualWidth = null;
let manualHeight = null;

let isDragging = false
let currentDragElement = null;
let currentDragData = null;

let allWords = [];
let currentWords = [];
let lastFilteredWords = [];
let currentPadding = 5;
let rotationMode = "none";
let minAngle = -90;
let maxAngle = 90;
let shape = "rect";
const datasets = {
    "animals": "Animals.json",
    "words": "words.json"
};
let wdColorMode = "default";
let bgColorMode = "white";

let customColor = "#93bfe1";
let gradientType = "random";
let gradientRange = 0.2;
const isCustomScaling = (wdColorMode === "custom");

let customBgColor = "#fff";
let isLoadedLayout = false;

function getContainerSize() {
    if (manualWidth && manualHeight) {
        return { width: manualWidth, height: manualHeight };
    }
    const container = document.getElementById("cloud-container");
    const rect = container.getBoundingClientRect();
    return {
        width: Math.floor(rect.width) || DEFAULT_WIDTH,
        height: Math.floor(rect.height) || DEFAULT_HEIGHT
    };
}
function updateCanvasSize(w, h) {
    manualWidth = w;
    manualHeight = h;
    
    const container = d3.select("#cloud-container");
    
    container.style("width", w + "px").style("height", h + "px");
    svg_p.attr("width", w).attr("height", h);

    svg_p.select("g.word-group")
        .attr("transform", `translate(${w / 2}, ${h / 2})`);

    isLoadedLayout = false; 
    forceRelayout(w, h);
}
function forceRelayout(targetW, targetH) {
    d3.layout.cloud()
        .size([targetW, targetH])
        .words(currentWords)
        .padding(currentPadding)
        .rotate(getRotation())
        .font("Impact")
        .fontSize(d => d.size)
        .on("end", renderWords)
        .start();
}

let svg_p;
document.addEventListener("DOMContentLoaded", () => {
    const { width, height } = getContainerSize();
    svg_p = d3.select("#cloud-container")
        .append("svg")
        // .attr("width", "100%")
        // .attr("height", "100%")
        .attr("width", width)
        .attr("height", height)
        .style("max-width", width + "px")
        .style("max-height", height + "px");
    loadWords("animals.json");
});
window.addEventListener("resize", () => {
    if (currentWords.length > 0) {
        relayout();
    }
});


function loadWords(file) {
    d3.json(file).then(words => {
        allWords = words;
        currentWords = words;
        relayout();
    })
}
function getRotation() {
    if (rotationMode === "none") 
        return () => 0;
    if (rotationMode === "custom")
        return () => Math.random() * (maxAngle - minAngle) + minAngle;
}
function getFilterWords(words) {
    const { width, height } = getContainerSize();
    if (shape === "rect") {
        return words;
    }
    if (shape === "circle") {
        const radius = Math.min(width, height) * 0.5;
        return words.filter(d => {
            return Math.sqrt(d.x * d.x + d.y * d.y) <= radius;
        });
    }
    if (shape === "ellipse") {
        const a = (width / 2) * 0.7;
        const b = (height / 2) * 0.7;
        
        return words.filter(d => {
            return d.x * d.x / Math.pow(a, 2) + d.y * d.y / Math.pow(b, 2) <= 1;
        });
    }
    if (shape === "heart") {
        const scale = Math.min(width, height) / 3; 
        return words.filter(d => {
            const x = d.x / scale;
            const y = -d.y / scale; 

            const x2 = x * x;
            const y2 = y * y;
            const term1 = x2 + y2 - 1;
            return (term1 * term1 * term1) - (x2 * y2 * y) <= 0;
        });
    }
    return words;
}
function getColorByMode(mode, d) {
    let h, s, l;

    if (mode === "custom") {
        let base = d3.hsl(customColor);
        h = base.h;
        s = base.s;

        if (d.lWeight === undefined) {
            if (gradientType === "random") {
                d.lWeight = Math.random() * 2 - 1;
            } else {
                let normalized = (d.size - 10) / 90; 
                d.lWeight = (0.5 - normalized) * 2; 
            }
        }

        l = Math.max(0.05, Math.min(0.95, base.l + (d.lWeight * gradientRange)));
        return d3.hsl(h, s, l).toString();
    }

    s = 0.7;
    const isDark = ["dark", "warm-bg", "cold-bg", "gray-bg"].includes(bgColorMode) || (bgColorMode === "custom" && d3.hsl(customBgColor).l < 0.5);
    l = isDark ? 0.7 : 0.4;
    if (mode === "warm") {
        h = Math.random() > 0.5 ? Math.random() * 60 : Math.random() * 60 + 300;
    } else if (mode === "cold") {
        h = Math.random() * 120 + 150;
    } else if (mode === "gray") {
        h = 0;
        s = 0;
        l = isDark ? 0.6 + Math.random() * 0.2 : 0.3 + Math.random() * 0.2;
    } else {
        h = Math.random() * 360;
    }
    return d3.hsl(h, s, l).toString();
}
// dynamic rendering
function relayout() {
    const { width, height } = getContainerSize();
    svg_p.attr("width", width)
        .attr("height", height);
    
    currentWords = allWords;
    currentWords.forEach(d => {
        delete d.sprite;   // 必须删！这是旧的像素快照
        delete d.hasText;  // 必须删！
        delete d.x;        // 坐标也要清，强制重新排版
        delete d.y;
        delete d.rotate;   // 旋转必须清，让 getRotation() 重新算
        // 不要在这里删 color 和 size，那是你的业务数据
    });

    d3.layout.cloud()
        .size([width, height])
        .padding(currentPadding)
        .words(currentWords)
        .rotate(getRotation())
        .font("Impact")
        .fontSize(d => d.size)
        .on("end", renderWords)
        .start();
}
function renderWords(words) {
    const { width, height } = getContainerSize();
    const filterWords = getFilterWords(words);

    let g = svg_p.select("g.word-group");
    if (g.empty()) {
        g = svg_p.append("g")
            .attr("class", "word-group")
            .attr("transform", `translate(${width / 2}, ${height / 2})`);
    }

    const texts = g.selectAll("text")
        .data(filterWords, d => d.text);

    texts.exit()
        .transition()
        .duration(isCustomScaling ? 100 : 800)
        .style("opacity", 0)
        .remove();

    const textsEnter = texts.enter()
        .append("text")
        .attr("text-anchor", "middle")
        .text(d => d.text)
        .style("font-family", d => d.font || "Impact")
        .style("opacity", 0)
        .attr("transform", d => `translate(${d.x},${d.y}) rotate(${d.rotate})`);

    textsEnter.merge(texts)
        .transition() // ← 启动动画
        .duration(isCustomScaling ? 100 : 1200)
        .ease(d3.easeCubicOut) 
        .attr("transform", d => `translate(${d.x},${d.y}) rotate(${d.rotate})`)
        .style("font-size", d => d.size + "px")
        .style("opacity", 1)
        .style("fill", d => {
            if (isLoadedLayout) return d.color;
            if (!d.color) {
                d.color = getColorByMode(wdColorMode, d);
            }
            return d.color;
        })
        .style("text-shadow", wdColorMode !== "default" && wdColorMode !== "custom" ? "0 0 5px rgba(255,255,255,0.1)" : "none");
    g.selectAll("text").call(drag);
}


// drag and drop
const drag = d3.drag()
    .on("start", dragStarted)
    .on("drag", dragged)
    .on("end", dragEnded);
function dragStarted(event, d){
    isDragging = true;
    currentDragElement = this;
    currentDragData = d;
    d3.select(this).raise().classed("active", true);
}
function dragged(event, d){
    const isFineTune = event.sourceEvent.shiftKey;
    const factor = isFineTune? 0.1 : 1;

    d.x += event.dx * factor;
    d.y += event.dy * factor;
    updateTransform(currentDragData);
}
function dragEnded(event, d){
    isDragging = false;
    currentDragElement = null;
    currentDragData = null;
    d3.select(this).classed("active", false);
}
function updateTransform(d){
    d3.select(currentDragElement || this)
        .attr("transform", `translate(${d.x}, ${d.y}) rotate(${d.rotate})`);
}



// mouse and keyboard events
d3.select(window).on("keydown", function(event){
    if(!isDragging || !currentDragData) return;

    const key = event.key;
    let delta = 0;

    if(key === "ArrowUp" || key === "ArrowLeft"){
        delta = 5;
    }
    else if(key === "ArrowDown" || key === "ArrowRight"){
        delta = -5;
    }

    if(delta!=0){
        event.preventDefault();
        currentDragData.rotate = (currentDragData.rotate + delta) % 360;
        updateTransform(currentDragData);
    }
});
d3.select(window).on("wheel", function(event){                                                                                     
    if(!isDragging || !currentDragData) return;

    event.preventDefault();
    const delta = event.deltaY < 0? -5 : 5;
    currentDragData.rotate = (currentDragData.rotate + delta) % 360;
    updateTransform(currentDragData);
});



// buttons
d3.select('#save-btn').on("click", () => {
    const layoutData = {
        config: {
            padding: currentPadding,
            wdColorMode: wdColorMode,
            bgColorMode: bgColorMode,
            customColor: customColor,
            customBgColor: customBgColor,
            gradientType: gradientType,
            gradientRange: gradientRange,
            shape: shape,
            rotationMode: rotationMode
        },
        words: currentWords.map(d => ({
            text: d.text,
            x: d.x,
            y: d.y,
            rotate: d.rotate,
            size: d.size,
            color: d.color, 
            lWeight: d.lWeight,
            font: d.font || "Impact"
        }))
    };

    const blob = new Blob([JSON.stringify(layoutData, null, 2)], {type: "application/json"});
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `word-cloud-${Date.now()}.json`;
    a.click();
});
d3.select('#load-btn').on("click", () => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json";
    input.onchange = (e) => {
        const file = e.target.files[0];
        const reader = new FileReader();
        reader.onload = () => {
            try {
                const data = JSON.parse(reader.result);

                if (data.config && data.words) {
                    const cfg = data.config;
                    currentPadding = cfg.padding || 5;
                    wdColorMode = cfg.wdColorMode || "default";
                    bgColorMode = cfg.bgColorMode || "white";
                    customColor = cfg.customColor || "#93bfe1";
                    customBgColor = cfg.customBgColor || "#fff";
                    gradientType = cfg.gradientType || "random";
                    gradientRange = cfg.gradientRange || 0.2;
                    shape = cfg.shape || "rect";
                    rotationMode = cfg.rotationMode || "none";

                    d3.select("#padding-slider").property("value", currentPadding);
                    d3.select("#wd-color-mode").property("value", wdColorMode);
                    d3.select("#bg-color-mode").property("value", bgColorMode);
                    d3.select("#gradient-type").property("value", gradientType);
                    d3.select("#gradient-range").property("value", gradientRange);
                    d3.select("#range-value").text(gradientRange);
                    d3.select("#shape").property("value", shape);
                    d3.select("#rotation-mode").property("value", rotationMode);
                    
                    d3.select("#custom-params").style("display", wdColorMode === "custom" ? "block" : "none");
                    d3.select("#custom-wd-color-picker").style("display", wdColorMode === "custom" ? "inline-block" : "none");
                    
                    const targetBg = bgColorMode === "custom" ? customBgColor : "#fff";
                    d3.select("#cloud-container").style("background-color", targetBg);

                    currentWords = data.words;
                } else {
                    currentWords = data;
                }

                isLoadedLayout = true;
                renderWords(currentWords);
                
            } catch (err) {
                console.error("加载失败，请检查文件格式:", err);
                alert("加载失败，文件格式可能不正确。");
            }
        };
        reader.readAsText(file);
    };
    input.click();
});
d3.select('#relayout-btn').on("click", () => {
    isLoadedLayout = false; // 重置时恢复到自动布局模式
    currentWords.forEach(word => {
        delete word.x;
        delete word.y;
        delete word.rotate;
        delete word.color;
        delete word.lWeight;
        delete word.font;
    });
    relayout();
});
d3.select("#export-png-btn").on("click", function() {
    const svgElement = document.querySelector("#cloud-container svg");
    const { width, height } = getContainerSize();
    
    const bgColor = d3.select("#cloud-container").style("background-color");

    const serializer = new XMLSerializer();
    let source = serializer.serializeToString(svgElement);
    
    const svgBlob = new Blob([source], {type: "image/svg+xml;charset=utf-8"});
    const url = URL.createObjectURL(svgBlob);

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext("2d");

    const image = new Image();
    image.onload = function() {
        context.fillStyle = bgColor;
        context.fillRect(0, 0, width, height);
        context.drawImage(image, 0, 0);
        
        const pngUrl = canvas.toDataURL("image/png");
        const downloadLink = document.createElement("a");
        downloadLink.href = pngUrl;
        downloadLink.download = "my-perfect-heart-cloud.png";
        downloadLink.click();
        
        URL.revokeObjectURL(url);
    };
    image.src = url;
});



// labels
d3.select("#padding-slider").on("input", function() {
    currentPadding = +this.value;
    relayout(); // 重新布局
});
d3.select("#rotation-mode").on("change", function() {
    rotationMode = this.value;
    if (rotationMode === "custom") {
        d3.select("#angle-inputs").style("display", "inline-block");
    }
    else {
        d3.select("#angle-inputs").style("display", "none");
    }
    relayout();
});
d3.select("#min-angle").on("input", function() {
    minAngle = +this.value;
    relayout();
});
d3.select("#max-angle").on("input", function() {
    maxAngle = +this.value;
    relayout();
});
d3.select("#shape").on("change", function() {
    shape = this.value;
    isLoadedLayout = false;
    relayout();
});
d3.select("#dataset-select").on("change", function() {
    const value = this.value;
    isLoadedLayout = false;
    if (value === "custom") {
        const input = document.createElement("input");
        input.type = "file";
        input.accept = ".json";
        input.onchange = (e) => {
            const file = e.target.files[0];
            const reader = new FileReader();
            reader.onload = () => {
                try {
                    currentWords = JSON.parse(reader.result);
                    relayout();
                }
                catch (err) {
                    console.error("Invalid JSON file:", err);
                }
            };
            reader.readAsText(file);
        };
        input.click();
    } 
    else {
        const file = datasets[value];
        loadWords(file);
    }
});

d3.select("#wd-color-mode").on("change", function() {
    wdColorMode = this.value;
    
    const isCustom = wdColorMode === "custom";
    d3.select("#custom-wd-color-picker").style("display", isCustom ? "inline-block" : "none");
    d3.select("#custom-params").style("display", isCustom ? "block" : "none");

    currentWords.forEach(word => {
        delete word.color;
        delete word.lWeight;
    });
    renderWords(currentWords);
});
d3.select("#custom-wd-color-picker").on("input", function() {
    customColor = this.value;
    renderWords(currentWords);
});
d3.select("#gradient-type").on("change", function() {
    gradientType = this.value;
    currentWords.forEach(word => {
        delete word.color;
        delete word.lWeight;
    });
    renderWords(currentWords);
});
d3.select("#gradient-range").on("input", function() {
    gradientRange = +this.value;
    d3.select("#range-value").text(gradientRange);
    
    currentWords.forEach(word => delete word.color);
    renderWords(currentWords);
});

d3.select("#bg-color-mode").on("change", function() {
    bgColorMode = this.value;
    const isCustom = bgColorMode === "custom";
    d3.select("#custom-bg-color-picker").style("display", isCustom ? "inline-block" : "none");
    
    const bgMap = {
        "white": "#ffffff",
        "dark": "#121212",
        "warm-bg": "#2a1a1a",
        "cold-bg": "#1a1a2a",
        "gray-bg": "#222222"
    };

    const targetColor = isCustom ? customBgColor : (bgMap[bgColorMode] || "#ffffff");

    d3.select("#cloud-container")
        .transition()
        .duration(1000)
        .style("background-color", targetColor);
    renderWords(currentWords);
});
d3.select("#custom-bg-color-picker").on("input", function() {
    customBgColor = this.value;
    d3.select("#cloud-container").style("background-color", customBgColor);
});

d3.select("#size-preset").on("change", function() {
    const value = this.value;
    const customDiv = d3.select("#custom-size-inputs");
    
    if (value === "custom") {
        customDiv.style("display", "block");
    } else {
        if (value === "default") {
            updateCanvasSize(DEFAULT_WIDTH, DEFAULT_HEIGHT);
        }
        else {
            customDiv.style("display", "none");
            const [w, h] = value.split("x").map(Number);
            updateCanvasSize(w, h);
        }
    }
});
d3.select("#apply-size-btn").on("click", function() {
    const w = +document.getElementById("custom-w").value;
    const h = +document.getElementById("custom-h").value;
    updateCanvasSize(w, h);
});

d3.select("#extract-btn").on("click", () => {
    const rawText = d3.select("#text-extract-input").property("value").trim();
    
    if (!rawText) {
        alert("Please enter some text first.");
        return;
    }

    const wordsArray = rawText.match(/[\u4e00-\u9fa5]+|\w+/g);

    if (!wordsArray || wordsArray.length === 0) {
        alert("No valid words found.");
        return;
    }

    const uniqueWords = [...new Set(wordsArray)];

    const formattedData = uniqueWords.map(word => {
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
            text: word,
            size: Math.round(size)
        };
    });

    allWords = JSON.parse(JSON.stringify(formattedData));
    currentWords = formattedData;

    d3.select("#dataset-select").property("value", "custom");
    isLoadedLayout = false;
    relayout();

    console.log(`Extracted ${uniqueWords.length} unique words.`);
});
