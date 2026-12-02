//обрано фреймворк Vue 3 (підключений через CDN), Vue працює зі звичайним HTML-шаблоном без JSX і без Babel, тому його найпростіше додати до вже готового проєкту на чистому HTML/JS

//конвертація одиниць виміру: для кожної категорії свій список одиниць.
//для довжини й ваги factor - скільки базових одиниць (метрів або кілограмів) в одній одиниці, тож API для них не потрібен
const UNIT_SETS = {
    currency: [
        { code: 'USD', title: 'USD (Долар США)' },
        { code: 'EUR', title: 'EUR (Євро)' },
        { code: 'UAH', title: 'UAH (Гривня)' }
    ],
    length: [//базова одиниця - метр
        { code: 'мм', title: 'мм (міліметр)', factor: 0.001 },
        { code: 'см', title: 'см (сантиметр)', factor: 0.01 },
        { code: 'м', title: 'м (метр)', factor: 1 },
        { code: 'км', title: 'км (кілометр)', factor: 1000 },
        { code: 'дюйм', title: 'дюйм', factor: 0.0254 },
        { code: 'фут', title: 'фут', factor: 0.3048 },
        { code: 'миля', title: 'миля', factor: 1609.344 }
    ],
    weight: [//базова одиниця - кілограм
        { code: 'г', title: 'г (грам)', factor: 0.001 },
        { code: 'кг', title: 'кг (кілограм)', factor: 1 },
        { code: 'т', title: 'т (тонна)', factor: 1000 },
        { code: 'унція', title: 'унція', factor: 0.028349523125 },
        { code: 'фунт', title: 'фунт', factor: 0.45359237 }
    ]
};

const DEFAULT_PAIRS = {//пара одиниць, яка ставиться при перемиканні категорії
    currency: ['USD', 'UAH'],
    length: ['м', 'км'],
    weight: ['кг', 'фунт']
};

//компонент ConverterForm: форма конвертера з власним реактивним станом
const ConverterForm = {
    props: ['rates', 'category'],//курси валют і обрана категорія приходять ЗВЕРХУ через props - компонент не звертається до глобальних змінних

    emits: ['save', 'pair-change'],//подія, яку компонент повідомляє батьківському застосунку

    data() {//власний реактивний стан компонента (замість querySelector і .value)
        return {
            amount: '',
            fromUnit: 'USD',
            toUnit: 'UAH'
            /* до конвертації одиниць список був лише валютний, тепер він залежить від категорії (computed units)
            units: [//список валют для <select>, рендериться циклом v-for
                { code: 'USD', title: 'USD (Долар США)' },
                { code: 'EUR', title: 'EUR (Євро)' },
                { code: 'UAH', title: 'UAH (Гривня)' }
            ]
            */
        };
    },

    watch: {//зміна пари валют (у т.ч. кнопкою swap) оновлює графік курсу
        pair() {
            this.$emit('pair-change', { from: this.fromUnit, to: this.toUnit, category: this.category });
        },
        category(newCategory) {//змінили категорію - ставимо типову пару одиниць цієї категорії
            const [from, to] = DEFAULT_PAIRS[newCategory] || DEFAULT_PAIRS.currency;
            this.fromUnit = from;
            this.toUnit = to;
        }
    },

    computed: {//похідне значення: Vue САМ перераховує його, коли змінюється amount, fromUnit, toUnit, rates або category
        units() {//список одиниць для <select> залежно від обраної категорії
            return UNIT_SETS[this.category] || UNIT_SETS.currency;
        },
        pair() {//одне значення на пару, щоб swap викликав лише одне оновлення
            return `${this.fromUnit}>${this.toUnit}`;
        },
        result() {
            const amount = Number(this.amount);//приводить до числа
            if (!amount || amount <= 0) {//та сама перевірка, що була в calculateConversion()
                return 0;
            }

            if (this.category === 'length' || this.category === 'weight') {//довжина й вага: через базову одиницю (метр/кілограм)
                const from = this.units.find((unit) => unit.code === this.fromUnit);
                const to = this.units.find((unit) => unit.code === this.toUnit);
                if (!from || !to) return 0;
                const converted = amount * from.factor / to.factor;
                return parseFloat(converted.toFixed(6));//до 6 знаків, бо 1 мм у км = 0.000001
            }

            if (!this.rates[this.fromUnit] || !this.rates[this.toUnit]) {//якщо курсу немає - повертаємо 0, а не NaN
                return 0;
            }
            const amountInUSD = amount / this.rates[this.fromUnit];//спочатку у долар, потім у цільову валюту
            const converted = amountInUSD * this.rates[this.toUnit];
            return Number(converted.toFixed(2));
        },
        resultText() {//валюта - завжди 2 знаки після коми, одиниці виміру - без зайвих нулів
            return this.category === 'currency' ? this.result.toFixed(2) : String(this.result);
        }
    },

    methods: {
        swap() {//обмін валют місцями: достатньо змінити стан, інтерфейс оновиться сам
            const temp = this.fromUnit;
            this.fromUnit = this.toUnit;
            this.toUnit = temp;
        },
        save() {//повідомляє батьківському застосунку, що запис треба додати в історію
            this.$emit('save', {
                amount: Number(this.amount),
                from: this.fromUnit,
                to: this.toUnit,
                result: this.result,
                category: this.category//тип конвертації зберігається разом із записом в історії
            });
            this.amount = '';//очищення поля (раніше це робив form.reset())
        }
    },

    //розмітка форми перенесена з index.html. v-model зв'язує поле зі станом, {{ }} виводить значення, @click і @submit - обробники подій. Кнопки «Порахувати» нема
    template: `
        <form id="converter-form" @submit.prevent="save">
            <div>
                <label for="input-value">Значення для конвертації:</label>
                <input type="number" id="input-value" name="inputValue" placeholder="Введіть число"
                       min="0.01" step="any" required v-model.number="amount">
            </div>

            <div class="units-wrapper">
                <div class="unit-field">
                    <label for="source-unit">Початкова одиниця:</label>
                    <select id="source-unit" name="sourceUnit" v-model="fromUnit">
                        <option v-for="unit in units" :key="unit.code" :value="unit.code">{{ unit.title }}</option>
                    </select>
                </div>

                <button type="button" id="swap-btn" title="Поміняти місцями"
                        aria-label="Поміняти одиниці місцями" @click="swap">&#8646;</button>

                <div class="unit-field">
                    <label for="target-unit">Кінцева одиниця:</label>
                    <select id="target-unit" name="targetUnit" v-model="toUnit">
                        <option v-for="unit in units" :key="unit.code" :value="unit.code">{{ unit.title }}</option>
                    </select>
                </div>
            </div>

            <button type="submit" id="convert-btn">Зберегти в історію</button>

            <div>
                <label for="result-output">Результат конвертації:</label>
                <output id="result-output" for="input-value source-unit target-unit">{{ resultText }} {{ toUnit }}</output>
            </div>
        </form>`
};

//кореневий застосунок зберігає курси валют і обрану категорію та передає їх у компонент
Vue.createApp({
    components: { ConverterForm },

    data() {
        return {
            rates: { USD: 1, EUR: 0.92, UAH: 41.5 },//стартові курси, поки не завантажились дані з API
            category: 'currency'//обрана категорія: currency / length / weight
        };
    },

    methods: {
        onPairChange(pair) {//практикум 12: передає зміну пари валют коду графіка у script.js
            document.dispatchEvent(new CustomEvent('pair-changed', { detail: pair }));
        },
        onSave(record) {//отримує запис від компонента й передає його коду історії у script.js
            document.dispatchEvent(new CustomEvent('conversion-saved', { detail: record }));
        }
    },

    mounted() {//script.js завантажує курси з API й повідомляє про це подією 'rates-loaded'
        document.addEventListener('rates-loaded', (event) => {
            this.rates = event.detail;//нове значення стану - результат у формі перерахується сам
        });

        //радіокнопки «Валюта / Довжина / Вага» стоять поза Vue (секція #category-selection), тому слухаємо їх звичайним addEventListener
        const radios = document.querySelectorAll('input[name="conversion-category"]');
        radios.forEach((radio) => {
            radio.addEventListener('change', () => {
                if (radio.checked) this.category = radio.value;
            });
        });
        const checked = document.querySelector('input[name="conversion-category"]:checked');
        if (checked) this.category = checked.value;//браузер може відновити вибір після F5
    }
}).mount('#app');