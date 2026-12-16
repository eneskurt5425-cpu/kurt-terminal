(function() {
function inspectCodeSnippet(codeText) {
const src = String(codeText || "");
const lines = src.split("\n");
const nonEmptyLines = lines.filter(function(l) { return l.trim().length > 0; }).length;
const openBraces = (src.match(/\{/g) || []).length;
const closeBraces = (src.match(/\}/g) || []).length;
const openParens = (src.match(/\(/g) || []).length;
const closeParens = (src.match(/\)/g) || []).length;

return {
totalLines: lines.length,
nonEmptyLines: nonEmptyLines,
braceBalanced: openBraces === closeBraces,
parenBalanced: openParens === closeParens,
braceDiff: openBraces - closeBraces,
parenDiff: openParens - closeParens
};
}

window.KurtWebLab = {
inspectCodeSnippet: inspectCodeSnippet
};
})();
