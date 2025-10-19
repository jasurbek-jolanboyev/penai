// Simple canvas "face" animation used as visual voice indicator.
// file: face.js
(function(){
  const canvas = document.getElementById('faceCanvas');
  if(!canvas) return;
  const ctx = canvas.getContext('2d');
  let t = 0;
  function draw() {
    ctx.clearRect(0,0,canvas.width,canvas.height);
    // background circle
    ctx.fillStyle = "#0ea5e9";
    ctx.beginPath();
    ctx.arc(80,80,74,0,Math.PI*2);
    ctx.fill();
    // eyes
    ctx.fillStyle = "#fff";
    ctx.beginPath(); ctx.arc(55,65,12,0,Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(105,65,12,0,Math.PI*2); ctx.fill();
    // pupils move with sine
    const offset = Math.sin(t/10)*3;
    ctx.fillStyle = "#111827";
    ctx.beginPath(); ctx.arc(55+offset,65,6,0,Math.PI*2); ctx.fill();
    ctx.beginPath(); ctx.arc(105+offset,65,6,0,Math.PI*2); ctx.fill();
    // mouth
    ctx.strokeStyle = "#111827";
    ctx.lineWidth = 4;
    ctx.beginPath();
    const mouthY = 100 + Math.sin(t/8)*4;
    ctx.arc(80, mouthY, 24, 0, Math.PI, false);
    ctx.stroke();
    t++;
    requestAnimationFrame(draw);
  }
  draw();
})();
