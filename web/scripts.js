const canvas = document.getElementById('plane');
const ctx = canvas.getContext('2d');
const centerX = canvas.width / 2;
const centerY = canvas.height / 2;
const scale = Math.min(centerX, centerY) / 5.6;

const form = document.getElementById('dataForm');
const xInput = document.getElementById('x');
const yInput = document.getElementById('y');
const xButtons = document.querySelectorAll('#xChoices button');
const submitButton = document.getElementById('submitButton');
const clearButton = document.getElementById('clearButton');
const clearError = document.getElementById('clearError');
const errorX = document.getElementById('errorX');
const errorY = document.getElementById('errorY');
const errorR = document.getElementById('errorR');
const requestError = document.getElementById('requestError');
const historyStatus = document.getElementById('historyStatus');
const tbody = document.querySelector('#resultsTable tbody');

const allowedX = ['-5', '-4', '-3', '-2', '-1', '0', '1', '2', '3'];
const allowedR = ['1', '1.5', '2', '2.5', '3'];

let results = [];

function toX(x) {
    return centerX + x * scale;
}

function toY(y) {
    return centerY - y * scale;
}

function drawArea(r) {
    ctx.fillStyle = '#b7dcf8';

    ctx.beginPath();
    ctx.moveTo(centerX, centerY);
    ctx.arc(centerX, centerY, r * scale, Math.PI, 3 * Math.PI / 2);
    ctx.closePath();
    ctx.fill();

    ctx.fillRect(toX(-r / 2), toY(0), r * scale / 2, r * scale);

    ctx.beginPath();
    ctx.moveTo(centerX, centerY);
    ctx.lineTo(toX(r), centerY);
    ctx.lineTo(centerX, toY(-r / 2));
    ctx.closePath();
    ctx.fill();
}

function drawAxes() {
    ctx.strokeStyle = '#162437';
    ctx.fillStyle = '#162437';
    ctx.lineWidth = 1;
    ctx.font = '14px Arial';

    ctx.beginPath();
    ctx.moveTo(12, centerY);
    ctx.lineTo(canvas.width - 12, centerY);
    ctx.moveTo(centerX, canvas.height - 12);
    ctx.lineTo(centerX, 12);

    for (let value = -5; value <= 5; value++) {
        if (value === 0) continue;

        const x = toX(value);
        const y = toY(value);

        ctx.moveTo(x, centerY - 4);
        ctx.lineTo(x, centerY + 4);
        ctx.moveTo(centerX - 4, y);
        ctx.lineTo(centerX + 4, y);

        ctx.textAlign = 'center';
        ctx.fillText(value, x, centerY + 18);
        ctx.textAlign = 'right';
        ctx.fillText(value, centerX - 8, y + 5);
    }

    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.fillText('X', canvas.width - 15, centerY - 9);
    ctx.fillText('Y', centerX + 14, 17);
}

function drawPoint(result) {
    ctx.fillStyle = '#0f284e';
    ctx.beginPath();
    ctx.arc(toX(result.x), toY(result.y), 4, 0, 2 * Math.PI);
    ctx.fill();
}

function drawGraph() {
    const r = form.elements.r.value;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    if (allowedR.includes(r)) {
        drawArea(Number(r));
    }
    drawAxes();
    results.forEach(drawPoint);
}

function addRow(result) {
    const row = tbody.insertRow(0);
    row.insertCell().textContent = result.x;
    row.insertCell().textContent = String(result.y).replace('.', ',');
    row.insertCell().textContent = String(result.r).replace('.', ',');
    row.insertCell().textContent = result.inside ? 'Попала' : 'Не попала';
    row.insertCell().textContent = new Date(result.time).toLocaleString('ru-RU');
    row.insertCell().textContent = result.elapsedMs.toLocaleString('ru-RU', {
        maximumFractionDigits: 3
    });
}

function renderHistory(history) {
    results = history;
    tbody.replaceChildren();
    results.forEach(addRow);
    drawGraph();
    historyStatus.textContent = results.length === 0 ? 'Проверок пока нет.' : '';
}

function setBusy(busy) {
    submitButton.disabled = busy;
    clearButton.disabled = busy;
}

async function clearHistory() {
    clearError.textContent = '';
    setBusy(true);

    try {
        const response = await fetch('/history', { method: 'DELETE' });
        if (!response.ok) {
            throw new Error('Не удалось очистить историю');
        }

        renderHistory(await response.json());
    } catch (error) {
        clearError.textContent = 'Не удалось очистить историю.';
    } finally {
        setBusy(false);
    }
}

async function loadHistory() {
    try {
        const response = await fetch('/history');
        if (!response.ok) {
            throw new Error('Не удалось загрузить историю');
        }

        const history = await response.json();
        if (!Array.isArray(history)) {
            throw new Error('Сервер вернул историю в неверном формате');
        }

        renderHistory(history);
    } catch (error) {
        historyStatus.textContent = 'Не удалось обновить историю. Обновите страницу для повторной загрузки.';
    }
}

function selectX(event) {
    const selectedButton = event.currentTarget;
    xInput.value = selectedButton.value;
    xButtons.forEach(button => button.setAttribute('aria-pressed', button === selectedButton));
    errorX.textContent = '';
}

async function checkPoint(event) {
    event.preventDefault();

    errorX.textContent = '';
    errorY.textContent = '';
    errorR.textContent = '';
    requestError.textContent = '';

    const yText = yInput.value.trim();
    const y = Number(yText.replace(',', '.'));

    if (!allowedX.includes(xInput.value)) {
        errorX.textContent = 'Выберите X из списка.';
    }

    if (!/^-?\d+([.,]\d+)?$/.test(yText) || !(y > -5 && y < 3)) {
        errorY.textContent = 'Введите число строго между -5 и 3.';
    }

    if (!allowedR.includes(form.elements.r.value)) {
        errorR.textContent = 'Выберите R из списка.';
    }

    if (errorX.textContent || errorY.textContent || errorR.textContent) return;

    const params = new URLSearchParams(new FormData(form));
    params.set('y', yText);
    setBusy(true);

    try {
        const response = await fetch(form.action + '?' + params);
        const result = await response.json();

        if (!response.ok) {
            requestError.textContent = result.error || 'Ошибка HTTP ' + response.status;
            return;
        }

        await loadHistory();
    } catch (error) {
        requestError.textContent = 'Не удалось получить ответ от сервера.';
    } finally {
        setBusy(false);
    }
}

xButtons.forEach(button => button.addEventListener('click', selectX));
form.querySelectorAll('input[name="r"]').forEach(radio => {
    radio.addEventListener('change', function() {
        errorR.textContent = '';
        drawGraph();
    });
});
form.addEventListener('submit', checkPoint);
clearButton.addEventListener('click', clearHistory);

drawGraph();
loadHistory().finally(() => {
    setBusy(false);
});
