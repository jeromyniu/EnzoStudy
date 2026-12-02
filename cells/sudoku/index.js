cells.sudoku = {
  styles: ['cells/sudoku/style.css'],
  template: cellTemplates.sudoku,
  mount(shadowRoot, window) {
    (function(document, window){

    const PUZZLES = sudokuPuzzles;

    const SIZE_BOX = {4:{bh:2,bw:2}, 6:{bh:2,bw:3}};
    const DINO_SVG = {"4": ["<svg viewBox=\"0 0 100 100\" xmlns=\"http://www.w3.org/2000/svg\">\n      <!-- 背帆 -->\n      <path d=\"M26 62 Q46 46 68 59 C69 38 61 20 47 19 C33 20 25 38 26 62 Z\" fill=\"#E8734A\" stroke=\"#C4552A\" stroke-width=\"1.6\"/>\n      <path d=\"M35 54 C35 38 39 25 45 20\" stroke=\"#C4552A\" stroke-width=\"2\" stroke-linecap=\"round\" fill=\"none\"/>\n      <path d=\"M47 54 L47 19\" stroke=\"#C4552A\" stroke-width=\"2\" stroke-linecap=\"round\" fill=\"none\"/>\n      <path d=\"M60 54 C60 39 56 25 50 20\" stroke=\"#C4552A\" stroke-width=\"2\" stroke-linecap=\"round\" fill=\"none\"/>\n      <!-- 尾巴 -->\n      <path d=\"M30 66 C21 68 15 64 8 55\" stroke=\"#3FA395\" stroke-width=\"11\" fill=\"none\" stroke-linecap=\"round\"/>\n      <!-- 腿 -->\n      <path d=\"M42 70 L40 84\" stroke=\"#3FA395\" stroke-width=\"9\" stroke-linecap=\"round\"/>\n      <path d=\"M40 86 L49 86\" stroke=\"#3FA395\" stroke-width=\"6.5\" stroke-linecap=\"round\"/>\n      <path d=\"M60 70 L60 84\" stroke=\"#3FA395\" stroke-width=\"9\" stroke-linecap=\"round\"/>\n      <path d=\"M60 86 L69 85\" stroke=\"#3FA395\" stroke-width=\"6.5\" stroke-linecap=\"round\"/>\n      <!-- 身体 -->\n      <ellipse cx=\"47\" cy=\"66\" rx=\"23\" ry=\"12\" fill=\"#3FA395\"/>\n      <!-- 颈 -->\n      <path d=\"M62 62 C70 58 75 56 80 56\" stroke=\"#3FA395\" stroke-width=\"12\" stroke-linecap=\"round\"/>\n      <!-- 鳄鱼长吻：上颚 -->\n      <path d=\"M76 48 L97 51 L97 57 L76 57 Z\" fill=\"#2F8A7E\"/>\n      <!-- 下颚 -->\n      <path d=\"M76 60 L94 60 L92 66 L76 65 Z\" fill=\"#3FA395\"/>\n      <!-- 牙 -->\n      <polygon points=\"79,58 82,62 85,58\" fill=\"#fff\"/>\n      <polygon points=\"87,58 90,62 93,58\" fill=\"#fff\"/>\n      <!-- 眼 -->\n      <circle cx=\"82\" cy=\"52\" r=\"2.4\" fill=\"#0B2B27\"/>\n    </svg>", "<svg viewBox=\"0 0 100 100\" xmlns=\"http://www.w3.org/2000/svg\">\n      <!-- 尾锤 -->\n      <circle cx=\"10\" cy=\"62\" r=\"10\" fill=\"#8A5A22\"/>\n      <circle cx=\"6\" cy=\"58\" r=\"2.6\" fill=\"#6B4415\"/>\n      <circle cx=\"12\" cy=\"66\" r=\"2.4\" fill=\"#6B4415\"/>\n      <!-- 尾巴 -->\n      <path d=\"M19 62 C27 65 34 65 41 63\" stroke=\"#C9893F\" stroke-width=\"10\" stroke-linecap=\"round\"/>\n      <!-- 腿 -->\n      <path d=\"M44 70 L42 82\" stroke=\"#C9893F\" stroke-width=\"8.5\" stroke-linecap=\"round\"/>\n      <path d=\"M42 84 L51 84\" stroke=\"#C9893F\" stroke-width=\"6\" stroke-linecap=\"round\"/>\n      <path d=\"M67 71 L67 82\" stroke=\"#C9893F\" stroke-width=\"8.5\" stroke-linecap=\"round\"/>\n      <path d=\"M67 84 L76 83\" stroke=\"#C9893F\" stroke-width=\"6\" stroke-linecap=\"round\"/>\n      <!-- 身体 -->\n      <ellipse cx=\"56\" cy=\"64\" rx=\"27\" ry=\"13\" fill=\"#C9893F\"/>\n      <!-- 背甲 -->\n      <path d=\"M30 62 C34 45 55 40 75 50 C81 53 84 58 84 62 Z\" fill=\"#8A5A22\"/>\n      <circle cx=\"43\" cy=\"55\" r=\"4\" fill=\"#E0A85C\"/>\n      <circle cx=\"56\" cy=\"50\" r=\"4\" fill=\"#E0A85C\"/>\n      <circle cx=\"69\" cy=\"54\" r=\"4\" fill=\"#E0A85C\"/>\n      <circle cx=\"50\" cy=\"61\" r=\"3.4\" fill=\"#E0A85C\"/>\n      <circle cx=\"63\" cy=\"60\" r=\"3.4\" fill=\"#E0A85C\"/>\n      <!-- 头 -->\n      <ellipse cx=\"87\" cy=\"67\" rx=\"10.5\" ry=\"8.5\" fill=\"#C9893F\"/>\n      <!-- 头角 -->\n      <path d=\"M79 62 L73 56\" stroke=\"#8A5A22\" stroke-width=\"4\" stroke-linecap=\"round\"/>\n      <path d=\"M95 63 L99 58\" stroke=\"#8A5A22\" stroke-width=\"4\" stroke-linecap=\"round\"/>\n      <!-- 嘴 -->\n      <path d=\"M90 71 L96 70\" stroke=\"#7B4A18\" stroke-width=\"2.4\" stroke-linecap=\"round\"/>\n      <!-- 眼 -->\n      <circle cx=\"91\" cy=\"65\" r=\"2.2\" fill=\"#3A2510\"/>\n    </svg>", "<svg viewBox=\"0 0 100 100\" xmlns=\"http://www.w3.org/2000/svg\">\n      <path d=\"M42 60 C29 63 18 58 7 47\" stroke=\"#5BA85E\" stroke-width=\"12\" fill=\"none\" stroke-linecap=\"round\"/>\n      <path d=\"M58 62 L57 76\" stroke=\"#5BA85E\" stroke-width=\"13\" stroke-linecap=\"round\"/>\n      <path d=\"M57 79 L68 80\" stroke=\"#5BA85E\" stroke-width=\"8\" stroke-linecap=\"round\"/>\n      <path d=\"M45 64 L43 77\" stroke=\"#5BA85E\" stroke-width=\"12\" stroke-linecap=\"round\"/>\n      <path d=\"M43 80 L53 81\" stroke=\"#5BA85E\" stroke-width=\"7.5\" stroke-linecap=\"round\"/>\n      <ellipse cx=\"51\" cy=\"55\" rx=\"21\" ry=\"16\" fill=\"#5BA85E\"/>\n      <path d=\"M60 47 L68 35\" stroke=\"#5BA85E\" stroke-width=\"15\" stroke-linecap=\"round\"/>\n      <path d=\"M68 30 L95 34 L93 50 L70 48 Z\" fill=\"#8C3A3A\"/>\n      <path d=\"M62 24 C74 18 90 22 96 30 C98 34 96 36 92 36 L68 34 C62 33 59 29 62 24 Z\" fill=\"#5BA85E\"/>\n      <path d=\"M70 50 L92 51 C90 58 82 62 74 59 C69 57 67 53 70 50 Z\" fill=\"#5BA85E\"/>\n      <polygon points=\"74,34 77,40 80,35\" fill=\"#fff\"/>\n      <polygon points=\"83,36 86,41 89,36\" fill=\"#fff\"/>\n      <polygon points=\"75,53 78,48 81,53\" fill=\"#fff\"/>\n      <polygon points=\"84,53 87,48 90,53\" fill=\"#fff\"/>\n      <circle cx=\"78\" cy=\"28\" r=\"3.4\" fill=\"#fff\"/>\n      <circle cx=\"78.8\" cy=\"28\" r=\"1.9\" fill=\"#1F3222\"/>\n      <path d=\"M66 57 L73 62\" stroke=\"#4E9152\" stroke-width=\"4.2\" stroke-linecap=\"round\"/>\n    </svg>", "<svg viewBox=\"0 0 100 100\" xmlns=\"http://www.w3.org/2000/svg\">\n      <path d=\"M15 54 L4 42\" stroke=\"#F5A742\" stroke-width=\"4.5\" stroke-linecap=\"round\"/>\n      <path d=\"M17 60 L3 55\" stroke=\"#F5A742\" stroke-width=\"4.5\" stroke-linecap=\"round\"/>\n      <path d=\"M18 66 L6 70\" stroke=\"#F5A742\" stroke-width=\"4.5\" stroke-linecap=\"round\"/>\n      <path d=\"M38 62 C26 64 18 62 15 58\" stroke=\"#6C8FE0\" stroke-width=\"11\" fill=\"none\" stroke-linecap=\"round\"/>\n      <path d=\"M41 68 L41 81\" stroke=\"#6C8FE0\" stroke-width=\"9\" stroke-linecap=\"round\"/>\n      <path d=\"M41 83 L50 83\" stroke=\"#6C8FE0\" stroke-width=\"6\" stroke-linecap=\"round\"/>\n      <path d=\"M61 68 L61 81\" stroke=\"#6C8FE0\" stroke-width=\"9\" stroke-linecap=\"round\"/>\n      <path d=\"M61 83 L70 83\" stroke=\"#6C8FE0\" stroke-width=\"6\" stroke-linecap=\"round\"/>\n      <ellipse cx=\"50\" cy=\"61\" rx=\"25\" ry=\"13.5\" fill=\"#6C8FE0\"/>\n      <polygon points=\"26,52 31,36 36,52\" fill=\"#F5A742\"/>\n      <polygon points=\"37,48 43,26 49,48\" fill=\"#F5A742\"/>\n      <polygon points=\"50,48 56,24 62,48\" fill=\"#F5A742\"/>\n      <polygon points=\"63,51 68,37 73,51\" fill=\"#F5A742\"/>\n      <path d=\"M72 61 C79 62 83 62 86 64\" stroke=\"#6C8FE0\" stroke-width=\"11\" stroke-linecap=\"round\"/>\n      <ellipse cx=\"90\" cy=\"65\" rx=\"10\" ry=\"7.5\" fill=\"#6C8FE0\"/>\n      <path d=\"M97 68 L99 67\" stroke=\"#4C6BB0\" stroke-width=\"2.2\" stroke-linecap=\"round\"/>\n      <circle cx=\"93\" cy=\"62\" r=\"2.2\" fill=\"#1F2A44\"/>\n    </svg>"], "6": ["<svg viewBox=\"0 0 100 100\" xmlns=\"http://www.w3.org/2000/svg\">\n      <!-- 背帆 -->\n      <path d=\"M26 62 Q46 46 68 59 C69 38 61 20 47 19 C33 20 25 38 26 62 Z\" fill=\"#E8734A\" stroke=\"#C4552A\" stroke-width=\"1.6\"/>\n      <path d=\"M35 54 C35 38 39 25 45 20\" stroke=\"#C4552A\" stroke-width=\"2\" stroke-linecap=\"round\" fill=\"none\"/>\n      <path d=\"M47 54 L47 19\" stroke=\"#C4552A\" stroke-width=\"2\" stroke-linecap=\"round\" fill=\"none\"/>\n      <path d=\"M60 54 C60 39 56 25 50 20\" stroke=\"#C4552A\" stroke-width=\"2\" stroke-linecap=\"round\" fill=\"none\"/>\n      <!-- 尾巴 -->\n      <path d=\"M30 66 C21 68 15 64 8 55\" stroke=\"#3FA395\" stroke-width=\"11\" fill=\"none\" stroke-linecap=\"round\"/>\n      <!-- 腿 -->\n      <path d=\"M42 70 L40 84\" stroke=\"#3FA395\" stroke-width=\"9\" stroke-linecap=\"round\"/>\n      <path d=\"M40 86 L49 86\" stroke=\"#3FA395\" stroke-width=\"6.5\" stroke-linecap=\"round\"/>\n      <path d=\"M60 70 L60 84\" stroke=\"#3FA395\" stroke-width=\"9\" stroke-linecap=\"round\"/>\n      <path d=\"M60 86 L69 85\" stroke=\"#3FA395\" stroke-width=\"6.5\" stroke-linecap=\"round\"/>\n      <!-- 身体 -->\n      <ellipse cx=\"47\" cy=\"66\" rx=\"23\" ry=\"12\" fill=\"#3FA395\"/>\n      <!-- 颈 -->\n      <path d=\"M62 62 C70 58 75 56 80 56\" stroke=\"#3FA395\" stroke-width=\"12\" stroke-linecap=\"round\"/>\n      <!-- 鳄鱼长吻：上颚 -->\n      <path d=\"M76 48 L97 51 L97 57 L76 57 Z\" fill=\"#2F8A7E\"/>\n      <!-- 下颚 -->\n      <path d=\"M76 60 L94 60 L92 66 L76 65 Z\" fill=\"#3FA395\"/>\n      <!-- 牙 -->\n      <polygon points=\"79,58 82,62 85,58\" fill=\"#fff\"/>\n      <polygon points=\"87,58 90,62 93,58\" fill=\"#fff\"/>\n      <!-- 眼 -->\n      <circle cx=\"82\" cy=\"52\" r=\"2.4\" fill=\"#0B2B27\"/>\n    </svg>", "<svg viewBox=\"0 0 100 100\" xmlns=\"http://www.w3.org/2000/svg\">\n      <!-- 尾锤 -->\n      <circle cx=\"10\" cy=\"62\" r=\"10\" fill=\"#8A5A22\"/>\n      <circle cx=\"6\" cy=\"58\" r=\"2.6\" fill=\"#6B4415\"/>\n      <circle cx=\"12\" cy=\"66\" r=\"2.4\" fill=\"#6B4415\"/>\n      <!-- 尾巴 -->\n      <path d=\"M19 62 C27 65 34 65 41 63\" stroke=\"#C9893F\" stroke-width=\"10\" stroke-linecap=\"round\"/>\n      <!-- 腿 -->\n      <path d=\"M44 70 L42 82\" stroke=\"#C9893F\" stroke-width=\"8.5\" stroke-linecap=\"round\"/>\n      <path d=\"M42 84 L51 84\" stroke=\"#C9893F\" stroke-width=\"6\" stroke-linecap=\"round\"/>\n      <path d=\"M67 71 L67 82\" stroke=\"#C9893F\" stroke-width=\"8.5\" stroke-linecap=\"round\"/>\n      <path d=\"M67 84 L76 83\" stroke=\"#C9893F\" stroke-width=\"6\" stroke-linecap=\"round\"/>\n      <!-- 身体 -->\n      <ellipse cx=\"56\" cy=\"64\" rx=\"27\" ry=\"13\" fill=\"#C9893F\"/>\n      <!-- 背甲 -->\n      <path d=\"M30 62 C34 45 55 40 75 50 C81 53 84 58 84 62 Z\" fill=\"#8A5A22\"/>\n      <circle cx=\"43\" cy=\"55\" r=\"4\" fill=\"#E0A85C\"/>\n      <circle cx=\"56\" cy=\"50\" r=\"4\" fill=\"#E0A85C\"/>\n      <circle cx=\"69\" cy=\"54\" r=\"4\" fill=\"#E0A85C\"/>\n      <circle cx=\"50\" cy=\"61\" r=\"3.4\" fill=\"#E0A85C\"/>\n      <circle cx=\"63\" cy=\"60\" r=\"3.4\" fill=\"#E0A85C\"/>\n      <!-- 头 -->\n      <ellipse cx=\"87\" cy=\"67\" rx=\"10.5\" ry=\"8.5\" fill=\"#C9893F\"/>\n      <!-- 头角 -->\n      <path d=\"M79 62 L73 56\" stroke=\"#8A5A22\" stroke-width=\"4\" stroke-linecap=\"round\"/>\n      <path d=\"M95 63 L99 58\" stroke=\"#8A5A22\" stroke-width=\"4\" stroke-linecap=\"round\"/>\n      <!-- 嘴 -->\n      <path d=\"M90 71 L96 70\" stroke=\"#7B4A18\" stroke-width=\"2.4\" stroke-linecap=\"round\"/>\n      <!-- 眼 -->\n      <circle cx=\"91\" cy=\"65\" r=\"2.2\" fill=\"#3A2510\"/>\n    </svg>", "<svg viewBox=\"0 0 100 100\" xmlns=\"http://www.w3.org/2000/svg\">\n      <path d=\"M42 60 C29 63 18 58 7 47\" stroke=\"#5BA85E\" stroke-width=\"12\" fill=\"none\" stroke-linecap=\"round\"/>\n      <path d=\"M58 62 L57 76\" stroke=\"#5BA85E\" stroke-width=\"13\" stroke-linecap=\"round\"/>\n      <path d=\"M57 79 L68 80\" stroke=\"#5BA85E\" stroke-width=\"8\" stroke-linecap=\"round\"/>\n      <path d=\"M45 64 L43 77\" stroke=\"#5BA85E\" stroke-width=\"12\" stroke-linecap=\"round\"/>\n      <path d=\"M43 80 L53 81\" stroke=\"#5BA85E\" stroke-width=\"7.5\" stroke-linecap=\"round\"/>\n      <ellipse cx=\"51\" cy=\"55\" rx=\"21\" ry=\"16\" fill=\"#5BA85E\"/>\n      <path d=\"M60 47 L68 35\" stroke=\"#5BA85E\" stroke-width=\"15\" stroke-linecap=\"round\"/>\n      <path d=\"M68 30 L95 34 L93 50 L70 48 Z\" fill=\"#8C3A3A\"/>\n      <path d=\"M62 24 C74 18 90 22 96 30 C98 34 96 36 92 36 L68 34 C62 33 59 29 62 24 Z\" fill=\"#5BA85E\"/>\n      <path d=\"M70 50 L92 51 C90 58 82 62 74 59 C69 57 67 53 70 50 Z\" fill=\"#5BA85E\"/>\n      <polygon points=\"74,34 77,40 80,35\" fill=\"#fff\"/>\n      <polygon points=\"83,36 86,41 89,36\" fill=\"#fff\"/>\n      <polygon points=\"75,53 78,48 81,53\" fill=\"#fff\"/>\n      <polygon points=\"84,53 87,48 90,53\" fill=\"#fff\"/>\n      <circle cx=\"78\" cy=\"28\" r=\"3.4\" fill=\"#fff\"/>\n      <circle cx=\"78.8\" cy=\"28\" r=\"1.9\" fill=\"#1F3222\"/>\n      <path d=\"M66 57 L73 62\" stroke=\"#4E9152\" stroke-width=\"4.2\" stroke-linecap=\"round\"/>\n    </svg>", "<svg viewBox=\"0 0 100 100\" xmlns=\"http://www.w3.org/2000/svg\">\n      <path d=\"M15 54 L4 42\" stroke=\"#F5A742\" stroke-width=\"4.5\" stroke-linecap=\"round\"/>\n      <path d=\"M17 60 L3 55\" stroke=\"#F5A742\" stroke-width=\"4.5\" stroke-linecap=\"round\"/>\n      <path d=\"M18 66 L6 70\" stroke=\"#F5A742\" stroke-width=\"4.5\" stroke-linecap=\"round\"/>\n      <path d=\"M38 62 C26 64 18 62 15 58\" stroke=\"#6C8FE0\" stroke-width=\"11\" fill=\"none\" stroke-linecap=\"round\"/>\n      <path d=\"M41 68 L41 81\" stroke=\"#6C8FE0\" stroke-width=\"9\" stroke-linecap=\"round\"/>\n      <path d=\"M41 83 L50 83\" stroke=\"#6C8FE0\" stroke-width=\"6\" stroke-linecap=\"round\"/>\n      <path d=\"M61 68 L61 81\" stroke=\"#6C8FE0\" stroke-width=\"9\" stroke-linecap=\"round\"/>\n      <path d=\"M61 83 L70 83\" stroke=\"#6C8FE0\" stroke-width=\"6\" stroke-linecap=\"round\"/>\n      <ellipse cx=\"50\" cy=\"61\" rx=\"25\" ry=\"13.5\" fill=\"#6C8FE0\"/>\n      <polygon points=\"26,52 31,36 36,52\" fill=\"#F5A742\"/>\n      <polygon points=\"37,48 43,26 49,48\" fill=\"#F5A742\"/>\n      <polygon points=\"50,48 56,24 62,48\" fill=\"#F5A742\"/>\n      <polygon points=\"63,51 68,37 73,51\" fill=\"#F5A742\"/>\n      <path d=\"M72 61 C79 62 83 62 86 64\" stroke=\"#6C8FE0\" stroke-width=\"11\" stroke-linecap=\"round\"/>\n      <ellipse cx=\"90\" cy=\"65\" rx=\"10\" ry=\"7.5\" fill=\"#6C8FE0\"/>\n      <path d=\"M97 68 L99 67\" stroke=\"#4C6BB0\" stroke-width=\"2.2\" stroke-linecap=\"round\"/>\n      <circle cx=\"93\" cy=\"62\" r=\"2.2\" fill=\"#1F2A44\"/>\n    </svg>", "<svg viewBox=\"0 0 100 100\" xmlns=\"http://www.w3.org/2000/svg\">\n      <path d=\"M16 72 C9 72 5 68 2 61\" stroke=\"#E2703A\" stroke-width=\"10\" stroke-linecap=\"round\"/>\n      <path d=\"M30 77 L28 88\" stroke=\"#E2703A\" stroke-width=\"10\" stroke-linecap=\"round\"/>\n      <path d=\"M28 90 L38 90\" stroke=\"#E2703A\" stroke-width=\"6.5\" stroke-linecap=\"round\"/>\n      <path d=\"M52 78 L52 88\" stroke=\"#E2703A\" stroke-width=\"10\" stroke-linecap=\"round\"/>\n      <path d=\"M52 90 L62 89\" stroke=\"#E2703A\" stroke-width=\"6.5\" stroke-linecap=\"round\"/>\n      <ellipse cx=\"42\" cy=\"68\" rx=\"25\" ry=\"15\" fill=\"#E2703A\"/>\n      <path d=\"M60 64 C66 57 70 51 73 46\" stroke=\"#E2703A\" stroke-width=\"15\" stroke-linecap=\"round\"/>\n      <path d=\"M73 37 C62 31 54 29 44 27\" stroke=\"#E2703A\" stroke-width=\"11\" stroke-linecap=\"round\"/>\n      <path d=\"M73 37 C62 31 54 29 44 27\" stroke=\"#C4552A\" stroke-width=\"3.6\" stroke-linecap=\"round\" opacity=\".28\"/>\n      <ellipse cx=\"79\" cy=\"44\" rx=\"15\" ry=\"12\" fill=\"#E2703A\"/>\n      <path d=\"M89 47 L99 50 L99 55 L89 53 Z\" fill=\"#C4552A\"/>\n      <path d=\"M89 51 L96 52\" stroke=\"#A8461F\" stroke-width=\"1.9\" stroke-linecap=\"round\"/>\n      <circle cx=\"84\" cy=\"40\" r=\"2.9\" fill=\"#3A1A0C\"/>\n    </svg>", "<svg viewBox=\"0 0 100 100\" xmlns=\"http://www.w3.org/2000/svg\">\n      <!-- 尾巴 -->\n      <path d=\"M27 68 C16 71 9 65 4 56\" stroke=\"#8B7BD8\" stroke-width=\"10\" stroke-linecap=\"round\"/>\n      <!-- 腿 -->\n      <path d=\"M36 72 L34 85\" stroke=\"#8B7BD8\" stroke-width=\"10\" stroke-linecap=\"round\"/>\n      <path d=\"M34 87 L44 87\" stroke=\"#8B7BD8\" stroke-width=\"6.5\" stroke-linecap=\"round\"/>\n      <path d=\"M58 73 L58 85\" stroke=\"#8B7BD8\" stroke-width=\"10\" stroke-linecap=\"round\"/>\n      <path d=\"M58 87 L68 86\" stroke=\"#8B7BD8\" stroke-width=\"6.5\" stroke-linecap=\"round\"/>\n      <!-- 身体 -->\n      <ellipse cx=\"46\" cy=\"66\" rx=\"25\" ry=\"14\" fill=\"#8B7BD8\"/>\n      <!-- 长颈 -->\n      <path d=\"M62 60 C66 42 70 28 75 18\" stroke=\"#8B7BD8\" stroke-width=\"12.5\" stroke-linecap=\"round\"/>\n      <!-- 头 -->\n      <ellipse cx=\"79\" cy=\"15\" rx=\"9.5\" ry=\"6.4\" fill=\"#8B7BD8\"/>\n      <path d=\"M86 17 L90 16\" stroke=\"#6A5BB8\" stroke-width=\"2\" stroke-linecap=\"round\"/>\n      <circle cx=\"83\" cy=\"12\" r=\"2.1\" fill=\"#241B45\"/>\n    </svg>"]};
    const COLORS   = ["#3FA395", "#C9893F", "#5BA85E", "#6C8FE0", "#E2703A", "#8B7BD8"];
    const LS_KEY   = 'kidSudoku.v1';

    const state = {
      size:4, level:'easy', index:0,
      grid:[], given:[], sel:null,
      mode:'animal', sound:true,
      conflicts:new Set(), hinted:new Set(),
      won:false, completed:{}
    };

    /* ---------------- DOM ---------------- */
    const board   = document.getElementById('board');
    const pad     = document.getElementById('pad');
    const dots    = document.getElementById('dots');
    const winLayer= document.getElementById('winLayer');
    const toastEl = document.getElementById('pgS_toast');
    const soundBtn= document.getElementById('soundBtn');
    const modeBtn = document.getElementById('modeBtn');
    const tipEl   = document.getElementById('tip');

    let cells = [];
    let padBtns = [];

    /* ---------------- 音效 ---------------- */
    let ac = null;
    function pgS_beep(freq, dur=0.09, type='sine', vol=0.07){
      if(!state.sound) return;
      try{
        ac = ac || new (window.AudioContext || window.webkitAudioContext)();
        if(ac.state === 'suspended') ac.resume();
        const o = ac.createOscillator(), g = ac.createGain();
        o.type = type; o.frequency.value = freq;
        g.gain.setValueAtTime(vol, ac.currentTime);
        g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
        o.connect(g); g.connect(ac.destination);
        o.start(); o.stop(ac.currentTime + dur);
      }catch(e){}
    }
    function pgS_happySound(){
      const notes = [523, 659, 784, 1047];
      notes.forEach((f,i)=> setTimeout(()=> pgS_beep(f, 0.16, 'triangle', 0.09), i*115));
    }

    /* ---------------- 提示条 ---------------- */
    let toastTimer = null;
    function pgS_toast(msg){
      toastEl.textContent = msg;
      toastEl.classList.add('show');
      clearTimeout(toastTimer);
      toastTimer = setTimeout(()=> toastEl.classList.remove('show'), 1600);
    }

    /* ---------------- 求解 ---------------- */
    function pgS_solveGrid(src, n){
      const g = src.map(r=>r.slice());
      const {bh,bw} = SIZE_BOX[n];
      const ok = (r,c,v)=>{
        for(let i=0;i<n;i++){ if(g[r][i]===v || g[i][c]===v) return false; }
        const br = Math.floor(r/bh)*bh, bc = Math.floor(c/bw)*bw;
        for(let i=br;i<br+bh;i++) for(let j=bc;j<bc+bw;j++) if(g[i][j]===v) return false;
        return true;
      };
      const go = ()=>{
        let best=null, bp=null;
        outer:
        for(let r=0;r<n;r++){
          for(let c=0;c<n;c++){
            if(g[r][c]) continue;
            const cand = [];
            for(let v=1;v<=n;v++) if(ok(r,c,v)) cand.push(v);
            if(!cand.length) return false;
            if(!best || cand.length < best.length){ best = cand; bp = [r,c]; }
            if(best.length === 1) break outer;
          }
        }
        if(!best) return true;
        for(const v of best){
          g[bp[0]][bp[1]] = v;
          if(go()) return true;
          g[bp[0]][bp[1]] = 0;
        }
        return false;
      };
      return go() ? g : null;
    }

    /* ---------------- 冲突检测 ---------------- */
    function pgS_computeConflicts(){
      const n = state.size, {bh,bw} = SIZE_BOX[n], g = state.grid;
      const bad = new Set();
      const mark = (arr)=>{
        const map = {};
        arr.forEach(([r,c])=>{
          const v = g[r][c];
          if(!v) return;
          (map[v] = map[v] || []).push([r,c]);
        });
        Object.values(map).forEach(list=>{
          if(list.length > 1) list.forEach(([r,c])=> bad.add(r+','+c));
        });
      };
      for(let r=0;r<n;r++) mark(Array.from({length:n},(_,c)=>[r,c]));
      for(let c=0;c<n;c++) mark(Array.from({length:n},(_,r)=>[r,c]));
      for(let br=0;br<n/bh;br++) for(let bc=0;bc<n/bw;bc++){
        const arr = [];
        for(let i=0;i<bh;i++) for(let j=0;j<bw;j++) arr.push([br*bh+i, bc*bw+j]);
        mark(arr);
      }
      return bad;
    }

    /* ---------------- 渲染 ---------------- */
    function pgS_buildBoard(){
      const n = state.size, {bh,bw} = SIZE_BOX[n];
      board.innerHTML = '';
      board.dataset.size = n;
      board.dataset.mode = state.mode;
      board.style.setProperty('--n', n);
      cells = [];
      for(let r=0;r<n;r++){
        for(let c=0;c<n;c++){
          const d = window.document.createElement('div');
          d.className = 'cell';
          const lastC = (c === n-1), lastR = (r === n-1);
          d.style.borderRight  = lastC ? '0' : (((c+1)%bw === 0) ? '3px solid #94A3BE' : '1.5px solid #D9E1EF');
          d.style.borderBottom = lastR ? '0' : (((r+1)%bh === 0) ? '3px solid #94A3BE' : '1.5px solid #D9E1EF');
          const sp = window.document.createElement('span');
          sp.className = 'v';
          d.appendChild(sp);
          d.addEventListener('click', ()=> pgS_onCell(r,c));
          board.appendChild(d);
          cells.push(d);
        }
      }
    }

    function pgS_buildPad(){
      const n = state.size;
      pad.innerHTML = '';
      pad.style.setProperty('--cnt', n);
      pad.dataset.cnt = n;
      padBtns = [];
      for(let v=1; v<=n; v++){
        const b = window.document.createElement('button');
        b.innerHTML = '<span class="sym"></span>';
        b.addEventListener('click', ()=> pgS_pick(v));
        pad.appendChild(b);
        padBtns.push(b);
      }
    }

    function pgS_symbolOf(v){
      if(!v) return '';
      return state.mode === 'animal' ? DINO_SVG[state.size][v-1] : String(v);
    }

    function pgS_update(){
      const n = state.size;
      board.dataset.mode = state.mode;
      state.conflicts = pgS_computeConflicts();
      const sel = state.sel;
      const selVal = sel ? state.grid[sel.r][sel.c] : 0;
      const {bh,bw} = SIZE_BOX[n];
      const selBr = sel ? Math.floor(sel.r/bh) : -1;
      const selBc = sel ? Math.floor(sel.c/bw) : -1;

      cells.forEach((d, i)=>{
        const r = Math.floor(i/n), c = i%n;
        const v = state.grid[r][c];
        const sp = d.firstChild;

        if(sp.dataset.v !== String(v)){
          sp.dataset.v = String(v);
          sp.innerHTML = pgS_symbolOf(v);
          if(v){ sp.classList.remove('pop'); void sp.offsetWidth; sp.classList.add('pop'); }
        }
        sp.style.color = (state.mode === 'num' && v) ? COLORS[v-1] : '';

        d.classList.toggle('given', !!state.given[r][c]);
        d.classList.toggle('conflict', state.conflicts.has(r+','+c));
        d.classList.toggle('pgS_hint', state.hinted.has(r+','+c) && !state.given[r][c]);

        const isSel = !!sel && sel.r === r && sel.c === c;
        d.classList.toggle('sel', isSel);
        const related = !!sel && !isSel && (sel.r === r || sel.c === c ||
          (Math.floor(r/bh) === selBr && Math.floor(c/bw) === selBc));
        d.classList.toggle('rel', related);
        d.classList.toggle('same', !!selVal && v === selVal && !isSel);
      });

      pgS_updatePad();
      pgS_updateDots();
    }

    function pgS_updatePad(){
      padBtns.forEach((b, i)=>{
        const v = i+1;
        const symEl = b.querySelector('.sym');
        symEl.innerHTML = pgS_symbolOf(v);
        symEl.style.color = COLORS[i];
        b.style.background = COLORS[i] + '14';
        b.style.boxShadow = 'inset 0 0 0 2px ' + COLORS[i] + '2E, 0 5px 14px rgba(120,140,180,.10)';
      });
    }

    function pgS_levelTotal(){
      const arr = PUZZLES[`${state.size}_${state.level}`];
      return arr ? arr.length : 5;
    }

    function pgS_updateDots(){
      const total = pgS_levelTotal();
      dots.innerHTML = '';
      for(let i=0;i<total;i++){
        const b = window.document.createElement('button');
        b.className = 'dot';
        if(i === state.index) b.classList.add('on');
        if(state.completed[`${state.size}_${state.level}_${i}`]) b.classList.add('done');
        b.addEventListener('click', ()=> pgS_gotoPuzzle(i));
        dots.appendChild(b);
      }
    }

    /* ---------------- 题目 ---------------- */
    function pgS_loadPuzzle(){
      const key = `${state.size}_${state.level}`;
      const pz = PUZZLES[key][state.index];
      state.grid = pz.map(r=>r.slice());
      state.given = pz.map(r=> r.map(v=> v !== 0));
      state.sel = null;
      state.hinted = new Set();
      state.won = false;
      winLayer.classList.remove('show');
      pgS_buildBoard();
      pgS_buildPad();
      pgS_update();
      pgS_save();
    }

    function pgS_gotoPuzzle(i){
      state.index = Math.max(0, Math.min(pgS_levelTotal()-1, i));
      pgS_loadPuzzle();
    }

    function pgS_onCell(r,c){
      if(state.won) return;
      state.sel = {r,c};
      pgS_update();
      pgS_beep(660, 0.04, 'sine', 0.03);
    }

    function pgS_pick(v){
      if(state.won) return;
      const sel = state.sel;
      if(!sel){ pgS_toast('先点一个空格哦 👆'); return; }
      const {r,c} = sel;
      if(state.given[r][c]){ pgS_toast('这是题目给的，不能改啦～'); return; }

      const before = state.grid[r][c];
      state.grid[r][c] = (before === v) ? 0 : v;
      pgS_update();

      if(state.grid[r][c]){
        pgS_beep(560, 0.07, 'sine', 0.06);
        if(state.conflicts.has(r+','+c)){
          const el = cells[r*state.size + c];
          el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake');
          setTimeout(()=> pgS_beep(200, 0.14, 'square', 0.05), 40);
        }
      } else {
        pgS_beep(380, 0.06, 'sine', 0.04);
      }
      pgS_save();
      pgS_checkWin();
    }

    function pgS_erase(){
      const sel = state.sel;
      if(!sel) { pgS_toast('先点一个格子哦 👆'); return; }
      if(state.given[sel.r][sel.c]) return;
      state.grid[sel.r][sel.c] = 0;
      pgS_update(); pgS_save();
    }

    function pgS_restart(){
      const key = `${state.size}_${state.level}`;
      const pz = PUZZLES[key][state.index];
      state.grid = pz.map(r=>r.slice());
      state.sel = null;
      state.hinted = new Set();
      state.won = false;
      winLayer.classList.remove('show');
      pgS_update(); pgS_save();
      pgS_toast('重新开始这道题 🔄');
    }

    function pgS_hint(){
      if(state.won) return;
      const n = state.size;
      const solved = pgS_solveGrid(state.grid, n);
      if(!solved) { pgS_toast('咦，这里有填错的格子，先改一改～'); return; }
      let target = null;
      if(state.sel && !state.given[state.sel.r][state.sel.c] && state.grid[state.sel.r][state.sel.c] !== solved[state.sel.r][state.sel.c]){
        target = state.sel;
      } else {
        const empty = [];
        for(let r=0;r<n;r++) for(let c=0;c<n;c++){
          if(!state.given[r][c] && state.grid[r][c] !== solved[r][c]) empty.push({r,c});
        }
        if(!empty.length) return;
        target = empty[Math.floor(Math.random()*empty.length)];
      }
      state.grid[target.r][target.c] = solved[target.r][target.c];
      state.hinted.add(target.r+','+target.c);
      state.sel = target;
      pgS_update();
      pgS_beep(880, 0.1, 'triangle', 0.07);
      pgS_save();
      pgS_checkWin();
    }

    function pgS_checkWin(){
      const n = state.size;
      if(state.grid.every(row=> row.every(v=> v))) {
        if(state.conflicts.size === 0){
          pgS_win();
        } else {
          pgS_toast('快好啦！有重复的小恐龙，找一找～');
        }
      }
    }

    function pgS_confetti(){
      const emojis = ['🎉','⭐','🌈','🎈','🍬','💖','🌟','🍭'];
      for(let i=0;i<34;i++){
        const el = window.document.createElement('div');
        el.className = 'pgS_confetti';
        el.textContent = emojis[Math.floor(Math.random()*emojis.length)];
        el.style.left = Math.random()*100 + 'vw';
        el.style.animationDuration = (1.9 + Math.random()*1.4) + 's';
        el.style.animationDelay = (Math.random()*0.5) + 's';
        el.style.fontSize = (20 + Math.random()*16) + 'px';
        document.appendChild(el);
        setTimeout(()=> el.remove(), 4000);
      }
    }

    function pgS_win(){
      state.won = true;
      state.completed[`${state.size}_${state.level}_${state.index}`] = 1;
      pgS_updateDots();
      pgS_save();
      pgS_happySound();
      pgS_confetti();
      const words = ['太棒了！','好厉害！','你真聪明！','满分小天才！'];
      document.getElementById('winTitle').textContent = words[Math.floor(Math.random()*words.length)];
      document.getElementById('winEmoji').textContent = ['🎉','🏆','🌟','🥳'][Math.floor(Math.random()*4)];
      document.getElementById('winText').textContent = `${state.size} 宫格 · ${pgS_levelName()} 第 ${state.index+1} 题完成啦～`;
      winLayer.classList.add('show');
    }

    function pgS_levelName(){
      return {easy:'容易', mid:'中等', hard:'困难'}[state.level];
    }

    /* ---------------- 存档 ---------------- */
    function pgS_save(){
      try{
        localStorage.setItem(LS_KEY, JSON.stringify({
          size: state.size, level: state.level, index: state.index,
          mode: state.mode, sound: state.sound,
          grid: state.grid, completed: state.completed
        }));
      }catch(e){}
    }

    function pgS_restore(){
      try{
        const raw = localStorage.getItem(LS_KEY);
        if(!raw) return false;
        const d = JSON.parse(raw);
        if(!d || ![4,6].includes(d.size)) return false;
        if(!['easy','mid','hard'].includes(d.level)) return false;
        const arr = PUZZLES[`${d.size}_${d.level}`] || [];
        if(typeof d.index !== 'number' || d.index < 0 || d.index >= arr.length) return false;
        state.size = d.size;
        state.level = d.level;
        state.index = d.index;
        state.mode = d.mode === 'num' ? 'num' : 'animal';
        state.sound = d.sound !== false;
        state.completed = d.completed || {};

        // 校验存档棋盘是否与本题匹配
        const key = `${state.size}_${state.level}`;
        const pz = PUZZLES[key][state.index];
        const g = d.grid;
        if(Array.isArray(g) && g.length === state.size && g.every(row => Array.isArray(row) && row.length === state.size)){
          const valid = g.every((row,r)=> row.every((v,c)=> pz[r][c] === 0 || pz[r][c] === v));
          if(valid) state.savedGrid = g;
        }
        return true;
      }catch(e){ return false; }
    }

    /* ---------------- 初始化 UI ---------------- */
    function pgS_syncSegs(){
      document.querySelectorAll('#sizeSeg .btn').forEach(b=>
        b.classList.toggle('on', Number(b.dataset.size) === state.size));
      document.querySelectorAll('#levelSeg .btn').forEach(b=>
        b.classList.toggle('on', b.dataset.level === state.level));
      soundBtn.innerHTML = state.sound
        ? '<svg viewBox="0 0 24 24" fill="none" stroke="#5C6780" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="#5C6780" stroke="none"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M18.5 5.5a9 9 0 0 1 0 13"/></svg>'
        : '<svg viewBox="0 0 24 24" fill="none" stroke="#A6B0C6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="#C3CBDC" stroke="none"/><line x1="16" y1="9" x2="22" y2="15"/><line x1="22" y1="9" x2="16" y2="15"/></svg>';
      modeBtn.textContent = state.mode === 'animal' ? '🦕' : '123';
      modeBtn.style.fontSize = state.mode === 'animal' ? '21px' : '14px';
    }

    document.querySelectorAll('#sizeSeg .btn').forEach(b=>{
      b.addEventListener('click', ()=>{
        const s = Number(b.dataset.size);
        if(s === state.size) return;
        state.size = s; state.index = 0;
        pgS_syncSegs(); pgS_loadPuzzle();
        pgS_beep(620,0.06);
      });
    });
    document.querySelectorAll('#levelSeg .btn').forEach(b=>{
      b.addEventListener('click', ()=>{
        if(b.dataset.level === state.level) return;
        state.level = b.dataset.level; state.index = 0;
        pgS_syncSegs(); pgS_loadPuzzle();
        pgS_beep(620,0.06);
      });
    });

    modeBtn.addEventListener('click', ()=>{
      state.mode = state.mode === 'animal' ? 'num' : 'animal';
      pgS_syncSegs();
      tipEl.textContent = state.mode === 'animal'
        ? '点一个空格，再选下面的小恐龙吧～'
        : '点一个空格，再选下面的数字吧～';
      // 强制刷新内容
      cells.forEach(d=> { delete d.firstChild.dataset.v; });
      pgS_update();
      pgS_save();
    });

    soundBtn.addEventListener('click', ()=>{
      state.sound = !state.sound;
      pgS_syncSegs();
      if(state.sound) pgS_beep(720,0.08);
      pgS_save();
    });

    document.getElementById('hintBtn').addEventListener('click', pgS_hint);
    document.getElementById('eraseBtn').addEventListener('click', pgS_erase);
    document.getElementById('restartBtn').addEventListener('click', pgS_restart);
    document.getElementById('nextBtn').addEventListener('click', ()=>{
      winLayer.classList.remove('show');
      pgS_gotoPuzzle((state.index + 1) % pgS_levelTotal());
    });
    document.getElementById('againBtn').addEventListener('click', ()=>{
      winLayer.classList.remove('show');
      pgS_restart();
    });
    document.getElementById('goNextBtn').addEventListener('click', ()=>{
      winLayer.classList.remove('show');
      pgS_gotoPuzzle((state.index + 1) % pgS_levelTotal());
    });

    // 键盘
    window.addEventListener('keydown', (e)=>{
      if(!state.sel) return;
      if(/^[1-6]$/.test(e.key)){
        const v = Number(e.key);
        if(v <= state.size) pgS_pick(v);
        return;
      }
      if(e.key === 'Backspace' || e.key === 'Delete'){ pgS_erase(); return; }
      const map = {ArrowUp:[-1,0], ArrowDown:[1,0], ArrowLeft:[0,-1], ArrowRight:[0,1]};
      if(map[e.key]){
        e.preventDefault();
        const [dr,dc] = map[e.key];
        const r = Math.max(0, Math.min(state.size-1, state.sel.r + dr));
        const c = Math.max(0, Math.min(state.size-1, state.sel.c + dc));
        state.sel = {r,c}; pgS_update();
      }
    });

    /* ---------------- 启动 ---------------- */
    if(!pgS_restore()){
      state.size = 4; state.level = 'easy'; state.index = 0;
    }
    pgS_syncSegs();
    pgS_loadPuzzle();
    if(state.savedGrid){
      state.grid = state.savedGrid.map(r=>r.slice());
      state.savedGrid = null;
      pgS_update();
      pgS_save();
    }

    window.pgS_beep = pgS_beep;
    window.pgS_buildBoard = pgS_buildBoard;
    window.pgS_buildPad = pgS_buildPad;
    window.pgS_checkWin = pgS_checkWin;
    window.pgS_computeConflicts = pgS_computeConflicts;
    window.pgS_confetti = pgS_confetti;
    window.pgS_erase = pgS_erase;
    window.pgS_gotoPuzzle = pgS_gotoPuzzle;
    window.pgS_happySound = pgS_happySound;
    window.pgS_hint = pgS_hint;
    window.pgS_levelName = pgS_levelName;
    window.pgS_levelTotal = pgS_levelTotal;
    window.pgS_loadPuzzle = pgS_loadPuzzle;
    window.pgS_onCell = pgS_onCell;
    window.pgS_pick = pgS_pick;
    window.pgS_restart = pgS_restart;
    window.pgS_restore = pgS_restore;
    window.pgS_save = pgS_save;
    window.pgS_solveGrid = pgS_solveGrid;
    window.pgS_symbolOf = pgS_symbolOf;
    window.pgS_syncSegs = pgS_syncSegs;
    window.pgS_toast = pgS_toast;
    window.pgS_update = pgS_update;
    window.pgS_updateDots = pgS_updateDots;
    window.pgS_updatePad = pgS_updatePad;
    window.pgS_win = pgS_win;
    })(shadowRoot, window);
  }
};
