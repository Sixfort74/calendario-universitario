document.addEventListener('DOMContentLoaded', () => {
    // DOM Elements
    const yearInput = document.getElementById('year-select');
    const yearOkBtn = document.getElementById('year-ok-btn');
    const generateBtn = document.getElementById('generate-btn');
    const resetBtn = document.getElementById('reset-btn');
    const saveBtn = document.getElementById('save-btn');
    const loadBtn = document.getElementById('load-btn');
    const printBtn = document.getElementById('print-btn');
    const calendarContainer = document.getElementById('calendar-container');
    const okBtns = document.querySelectorAll('.ok-btn:not(#year-ok-btn)');

    // Input Groups
    const ordInputs = [
        { start: document.getElementById('ord-1-start'), end: document.getElementById('ord-1-end') },
        { start: document.getElementById('ord-2-start'), end: document.getElementById('ord-2-end') },
        { start: document.getElementById('ord-3-start'), end: document.getElementById('ord-3-end') }
    ];
    const extraInputs = [
        { start: document.getElementById('extra-1-start'), end: document.getElementById('extra-1-end') },
        { start: document.getElementById('extra-2-start'), end: document.getElementById('extra-2-end') }
    ];

    // --- Initialization ---

    // Set default year if empty
    if (!yearInput.value) yearInput.value = new Date().getFullYear();

    // Initial Load (Optional: Auto-load or just generate default)
    // User requested "Carica Dati" button, so maybe we don't auto-load? 
    // But usually persistence implies auto-load. I'll auto-load for better UX.
    loadData();
    generateCalendar();

    // --- Event Listeners ---

    // Year OK
    yearOkBtn.addEventListener('click', () => {
        generateCalendar();
    });

    // Generate (Aggiorna)
    generateBtn.addEventListener('click', () => {
        generateCalendar();
    });

    // Exam OK Buttons
    okBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            generateCalendar();
        });
    });

    // Reset
    resetBtn.addEventListener('click', () => {
        if (confirm('Sei sicuro di voler cancellare tutti i dati e ripristinare il calendario?')) {
            resetAll();
        }
    });

    // Save
    saveBtn.addEventListener('click', () => {
        saveData();
    });

    // Load
    loadBtn.addEventListener('click', () => {
        loadData();
        generateCalendar();
        alert('Dati caricati con successo!');
    });

    // Print
    printBtn.addEventListener('click', () => {
        window.print();
    });

    // --- Core Logic ---

    function generateCalendar() {
        const year = parseInt(yearInput.value);
        if (isNaN(year)) {
            alert('Inserisci un anno valido.');
            return;
        }

        calendarContainer.innerHTML = '';
        const holidays = getHolidays(year);
        const examRanges = getExamRanges();

        for (let month = 0; month < 12; month++) {
            const monthCard = createMonthCard(year, month, holidays, examRanges);
            calendarContainer.appendChild(monthCard);
        }
    }

    function createMonthCard(year, month, holidays, examRanges) {
        const monthCard = document.createElement('div');
        monthCard.className = 'month-card';

        const date = new Date(year, month, 1);
        const monthName = date.toLocaleString('it-IT', { month: 'long' });

        const title = document.createElement('div');
        title.className = 'month-title';
        title.textContent = monthName;
        monthCard.appendChild(title);

        const grid = document.createElement('div');
        grid.className = 'days-grid';

        // Headers
        ['Lun', 'Mar', 'Mer', 'Gio', 'Ven', 'Sab', 'Dom'].forEach(d => {
            const h = document.createElement('div');
            h.className = 'day-header';
            h.textContent = d;
            grid.appendChild(h);
        });

        // Empty slots
        let firstDay = date.getDay(); // 0=Sun, 1=Mon
        firstDay = firstDay === 0 ? 6 : firstDay - 1; // Shift to Mon=0, Sun=6

        for (let i = 0; i < firstDay; i++) {
            const empty = document.createElement('div');
            empty.className = 'day empty';
            grid.appendChild(empty);
        }

        // Days
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        for (let d = 1; d <= daysInMonth; d++) {
            const dayEl = document.createElement('div');
            dayEl.className = 'day';
            dayEl.textContent = d;

            const currentDate = new Date(year, month, d);
            const dateStr = formatDate(currentDate);
            const dayOfWeek = currentDate.getDay(); // 0=Sun, 6=Sat

            // 1. Identify Holiday Status
            let isHoliday = false;
            let isSanRanieri = false;
            let isSanJacopo = false;
            let holidayName = '';

            if (holidays[dateStr]) {
                isHoliday = true;
                holidayName = holidays[dateStr];
                if (holidayName.includes('San Ranieri')) isSanRanieri = true;
                if (holidayName.includes('San Jacopo')) isSanJacopo = true;
            }
            if (dayOfWeek === 0) { // Sunday
                isHoliday = true;
                if (!holidayName) holidayName = 'Domenica';
            }

            // 2. Check Exams
            let isExam = false;
            let examType = '';

            for (const range of examRanges) {
                // Normalize to midnight for comparison
                const check = new Date(year, month, d);
                const start = new Date(range.start.getFullYear(), range.start.getMonth(), range.start.getDate());
                const end = new Date(range.end.getFullYear(), range.end.getMonth(), range.end.getDate());

                if (check >= start && check <= end) {
                    if (range.type === 'ord') {
                        // Ordinary: Mon-Fri (1-5). 
                        // Exclude: Holidays (unless it's ONLY San Jacopo).
                        // Exclude: San Ranieri.

                        // Logic:
                        // If it's Sat(6) or Sun(0) -> NO.
                        // If it's San Ranieri -> NO.
                        // If it's a Holiday AND NOT San Jacopo -> NO. (Means we block on all holidays except San Jacopo)

                        const isWeekend = (dayOfWeek === 0 || dayOfWeek === 6);
                        const isBlockedHoliday = isHoliday && !isSanJacopo; // Block if holiday, unless it's San Jacopo

                        if (!isWeekend && !isSanRanieri && !isBlockedHoliday) {
                            isExam = true;
                            examType = 'ordinary';
                        }

                    } else if (range.type === 'extra') {
                        // Extraordinary: Mon-Sat (1-6).
                        // Exclude: Holidays (unless it's ONLY San Jacopo).
                        // Exclude: San Ranieri.

                        // Logic:
                        // If it's Sun(0) -> NO.
                        // If it's San Ranieri -> NO.
                        // If it's a Holiday AND NOT San Jacopo -> NO.

                        const isSunday = (dayOfWeek === 0);
                        const isBlockedHoliday = isHoliday && !isSanJacopo;

                        if (!isSunday && !isSanRanieri && !isBlockedHoliday) {
                            isExam = true;
                            examType = 'extra';
                        }
                    }
                }
            }

            // 3. Apply Classes
            // Exam classes first (backgrounds)
            if (isExam) {
                dayEl.classList.add(examType === 'ordinary' ? 'exam-ordinary' : 'exam-extra');
                dayEl.title = examType === 'ordinary' ? 'Appello Ordinario' : 'Appello Straordinario';
            }

            // Holiday classes overlay (text color / border)
            if (isHoliday) {
                if (isSanJacopo || isSanRanieri) {
                    dayEl.classList.add('patron');
                } else {
                    dayEl.classList.add('holiday');
                }
                const currentTitle = dayEl.title ? dayEl.title + ' - ' : '';
                dayEl.title = currentTitle + holidayName;
            }

            grid.appendChild(dayEl);
        }

        monthCard.appendChild(grid);
        return monthCard;
    }

    function getExamRanges() {
        const ranges = [];

        ordInputs.forEach(i => {
            if (i.start.value && i.end.value) {
                ranges.push({
                    start: new Date(i.start.value),
                    end: new Date(i.end.value),
                    type: 'ord'
                });
            }
        });

        extraInputs.forEach(i => {
            if (i.start.value && i.end.value) {
                ranges.push({
                    start: new Date(i.start.value),
                    end: new Date(i.end.value),
                    type: 'extra'
                });
            }
        });

        return ranges;
    }

    function getHolidays(year) {
        const h = {};
        // Fixed
        h[`${year}-01-01`] = 'Capodanno';
        h[`${year}-01-06`] = 'Epifania';
        h[`${year}-04-25`] = 'Festa della Liberazione';
        h[`${year}-05-01`] = 'Festa dei Lavoratori';
        h[`${year}-06-02`] = 'Festa della Repubblica';
        h[`${year}-08-15`] = 'Ferragosto';
        h[`${year}-11-01`] = 'Tutti i Santi';
        h[`${year}-12-08`] = 'Immacolata Concezione';
        h[`${year}-12-25`] = 'Natale';
        h[`${year}-12-26`] = 'Santo Stefano';

        // Patrons
        h[`${year}-06-17`] = 'San Ranieri (Pisa)';
        h[`${year}-07-25`] = 'San Jacopo (Pistoia)';

        // Easter
        const easter = getEaster(year);
        const easterMonday = new Date(easter);
        easterMonday.setDate(easter.getDate() + 1);

        h[formatDate(easter)] = 'Pasqua';
        h[formatDate(easterMonday)] = 'Lunedì dell\'Angelo';

        return h;
    }

    function getEaster(year) {
        const f = Math.floor,
            G = year % 19,
            C = f(year / 100),
            H = (C - f(C / 4) - f((8 * C + 13) / 25) + 19 * G + 15) % 30,
            I = H - f(H / 28) * (1 - f(29 / (H + 1)) * f((21 - G) / 11)),
            J = (year + f(year / 4) + I + 2 - C + f(C / 4)) % 7,
            L = I - J,
            month = 3 + f((L + 40) / 44),
            day = L + 28 - 31 * f(month / 4);

        return new Date(year, month - 1, day);
    }

    function formatDate(date) {
        return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
    }

    function saveData() {
        const data = {
            year: yearInput.value,
            ord: ordInputs.map(i => ({ start: i.start.value, end: i.end.value })),
            extra: extraInputs.map(i => ({ start: i.start.value, end: i.end.value }))
        };
        localStorage.setItem('calendarData', JSON.stringify(data));
        alert('Dati salvati!');
    }

    function loadData() {
        const json = localStorage.getItem('calendarData');
        if (json) {
            try {
                const data = JSON.parse(json);
                if (data.year) yearInput.value = data.year;

                if (data.ord) {
                    data.ord.forEach((d, idx) => {
                        if (ordInputs[idx]) {
                            ordInputs[idx].start.value = d.start;
                            ordInputs[idx].end.value = d.end;
                        }
                    });
                }
                if (data.extra) {
                    data.extra.forEach((d, idx) => {
                        if (extraInputs[idx]) {
                            extraInputs[idx].start.value = d.start;
                            extraInputs[idx].end.value = d.end;
                        }
                    });
                }
            } catch (e) {
                console.error('Error loading data', e);
            }
        }
    }

    function resetAll() {
        // Clear inputs
        ordInputs.forEach(i => { i.start.value = ''; i.end.value = ''; });
        extraInputs.forEach(i => { i.start.value = ''; i.end.value = ''; });

        // Clear storage
        localStorage.removeItem('calendarData');

        // Refresh
        generateCalendar();
    }
});
