// Game configuration
const ROWS = 3, COLS = 6;
let startRow = Math.floor(ROWS/2);
let current = { r: startRow, c: 0 };
const boardEl = document.getElementById('board');
const msgEl = document.getElementById('message');
const active = new Set(); // set of "r,c" strings for activated cells
const correctPath = new Set(); // hidden single correct path
let pathSeq = []; // ordered sequence of path cells (for hints)
let hintBudget = 1; // number of hints allowed per game

// generate a continuous path that only moves up, down or right (no diagonals, no left)
function generatePath(start){
    correctPath.clear();
    pathSeq = [];
    let r = start;
    let c = 0;
    if(!correctPath.has(key(r,c))){ correctPath.add(key(r,c)); pathSeq.push(key(r,c)); }
    while(c < COLS - 1){
        // choose next row for the next column as r-1, r, or r+1 (within bounds)
        const candidates = [];
        if(r-1 >= 0) candidates.push(r-1);
        candidates.push(r);
        if(r+1 < ROWS) candidates.push(r+1);
        const nextRow = candidates[Math.floor(Math.random()*candidates.length)];

        // move vertically within the same column until we reach nextRow
        while(r !== nextRow){
            r += (nextRow > r) ? 1 : -1;
            // vertical move stays in same column c
            if(!correctPath.has(key(r,c))){ correctPath.add(key(r,c)); pathSeq.push(key(r,c)); }
        }

        // now move right one column
        c += 1;
        if(!correctPath.has(key(r,c))){ correctPath.add(key(r,c)); pathSeq.push(key(r,c)); }
    }
}

function key(r,c){ return `${r},${c}`; }

function createBoard(){
    boardEl.style.gridTemplateColumns = `repeat(${COLS}, var(--cell-size))`;
    boardEl.innerHTML = '';
    for(let r=0;r<ROWS;r++){
        for(let c=0;c<COLS;c++){
            const cell = document.createElement('div');
            cell.className = 'cell';
            cell.setAttribute('role','gridcell');
            cell.dataset.r = r; cell.dataset.c = c;
            cell.tabIndex = 0;
            // label for small accessibility
            cell.title = `Row ${r+1}, Column ${c+1}`;
            if(r===startRow && c===0) cell.classList.add('start');
            // only reveal the starting cell as active/current
            if(r===current.r && c===current.c){ cell.classList.add('active','current'); active.add(key(r,c)); }
            cell.addEventListener('click', onCellClick);
            cell.addEventListener('keydown', (e)=>{ if(e.key==='Enter' || e.key===' '){ e.preventDefault(); onCellClick.call(cell, e); } });
            boardEl.appendChild(cell);
        }
    }
    updateMessage('Make your path to the right edge. Click adjacent cells (up/down/right).');
}

function updateMessage(text){ msgEl.textContent = text; }

let gameActive = true;
function disableBoard(){ clearHint(); document.querySelectorAll('.cell').forEach(x=> x.style.pointerEvents='none'); gameActive = false; updateHintUI(); }
function enableBoard(){ document.querySelectorAll('.cell').forEach(x=> x.style.pointerEvents='auto'); gameActive = true; updateHintUI(); }

let moves = 0;
const movesEl = document.getElementById('movesCount');
const hintBtn = document.getElementById('hint');
const hintCountEl = document.getElementById('hintCount');

function updateHintUI(){
    hintCountEl.textContent = hintBudget;
    hintBtn.disabled = (hintBudget <= 0) || !gameActive;
}

function updateMoves(){ movesEl.textContent = moves; }

function onCellClick(e){
    const r = Number(this.dataset.r), c = Number(this.dataset.c);
    // if this cell was hinted, clear the hint when clicked
    if(this.classList.contains('hint')) clearHint();
    const clickedKey = key(r,c);
    // clicking current does nothing
    if(r===current.r && c===current.c) return;
    // if already active but not current, disallow (no backtracking)
    if(active.has(clickedKey)){
        updateMessage('Backtracking is not allowed — choose an adjacent unactivated square.');
        return;
    }
    const dr = r - current.r, dc = c - current.c;
    // allowed directions: up (dr = -1, dc = 0), down (dr = 1, dc = 0), right (dr = 0, dc = 1)
    const isAllowedDirection = (dc === 1 && dr === 0) || (dc === 0 && Math.abs(dr) === 1);
    if(isAllowedDirection){
        // only accept if this cell is on the hidden correct path
        if(correctPath.has(clickedKey)){
            // correct move
            active.add(clickedKey);
            this.classList.add('active');
            // remove previous current highlight
            const prev = document.querySelector('.cell.current');
            if(prev) prev.classList.remove('current');
            // set new current
            current = { r, c };
            this.classList.add('current');
            moves += 1; updateMoves();
            updateMessage(`Moved to row ${r+1}, column ${c+1}.`);
            // check win
            if(c === COLS - 1){
                updateMessage('You reached the right side — You win!');
                // reveal full path for feedback
                revealPath();
                disableBoard();
            }
        } else {
            // adjacent but wrong -> death
            this.classList.add('dead');
            this.classList.add('active');
            updateMessage('Wrong move — you fell off the path and died. Game over.');
            // reveal correct path after failing
            revealPath();
            disableBoard();
        }
    } else {
        // disallowed direction (left or diagonal) -> death
        this.classList.add('dead');
        this.classList.add('active');
        updateMessage('Invalid direction — you fell off the path and died. Game over.');
        revealPath();
        disableBoard();
    }
}

// keyboard support: arrow keys map to moves (Up, Down, Right, Left)
function getCellEl(r,c){
    return boardEl.querySelector(`.cell[data-r='${r}'][data-c='${c}']`);
}

document.addEventListener('keydown', (e)=>{
    if(!gameActive) return;
    const key = e.key;
    let targetR = current.r, targetC = current.c;
    if(key === 'ArrowUp'){ targetR = current.r - 1; }
    else if(key === 'ArrowDown'){ targetR = current.r + 1; }
    else if(key === 'ArrowRight'){ targetC = current.c + 1; }
    else if(key === 'ArrowLeft'){ targetC = current.c - 1; }
    else return; // ignore other keys

    e.preventDefault();
    // out of bounds => immediate invalid (fall off)
    if(targetR < 0 || targetR >= ROWS || targetC < 0 || targetC >= COLS){
        updateMessage('Invalid direction — you fell off the path and died. Game over.');
        revealPath();
        disableBoard();
        return;
    }

    const targetCell = getCellEl(targetR, targetC);
    if(targetCell) onCellClick.call(targetCell);
});

// Hint logic: reveal the next correct cell and persist until clicked
let hintedCell = null;
function clearHint(){
    if(hintedCell){ hintedCell.classList.remove('hint'); hintedCell = null; }
}

function showHint(){
    if(!gameActive) return;
    if(hintedCell) { updateMessage('You already have a persistent hint. Click the highlighted cell.'); return; }
    if(hintBudget <= 0){ updateMessage('No hints remaining.'); return; }
    // find current index in sequence
    const curKey = key(current.r, current.c);
    const idx = pathSeq.indexOf(curKey);
    if(idx === -1){ updateMessage('No hint available.'); return; }
    const nextIdx = idx + 1;
    if(nextIdx >= pathSeq.length){ updateMessage('You are at the end — no hint.'); return; }
    const nextKey = pathSeq[nextIdx];
    const [nr, nc] = nextKey.split(',').map(Number);
    const cell = getCellEl(nr, nc);
    if(!cell) return;
    clearHint();
    cell.classList.add('hint');
    hintedCell = cell;
    // consume a hint from the budget when shown
    hintBudget -= 1; updateHintUI();
    updateMessage('Hint: highlighted cell is the next correct move. Click it to use the hint.');
}

document.getElementById('hint').addEventListener('click', ()=>{
    showHint();
});

function revealPath(){
    // remove any hint highlight
    clearHint();
    // show the hidden path for feedback
    document.querySelectorAll('.cell').forEach(cell=>{
        const k = key(Number(cell.dataset.r), Number(cell.dataset.c));
        if(correctPath.has(k) && !cell.classList.contains('dead')){
            cell.classList.add('active');
        }
    });
}

document.getElementById('reset').addEventListener('click', ()=>{
    active.clear();
    clearHint();
    startRow = Math.floor(ROWS/2);
    current = { r: startRow, c: 0 };
    moves = 0; updateMoves();
    hintBudget = 1; updateHintUI();
    generatePath(startRow);
    createBoard();
    enableBoard();
});

document.getElementById('shuffle').addEventListener('click', ()=>{
    active.clear();
    clearHint();
    startRow = Math.floor(Math.random()*ROWS);
    current = { r: startRow, c: 0 };
    moves = 0; updateMoves();
    hintBudget = 1; updateHintUI();
    generatePath(startRow);
    createBoard();
    enableBoard();
});

// initialize
generatePath(startRow);
createBoard();
updateHintUI();
