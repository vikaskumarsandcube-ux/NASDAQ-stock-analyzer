import { LitElement, html, css, unsafeCSS } from 'lit';
import styles from './stock-identifier-styles.css?inline';
import { stockIdentifiers } from '../services/stock-identifiers';
import { Chart } from 'frappe-charts';

export class StockIdentifier extends LitElement {
    static styles = [
        unsafeCSS(styles),
        css `
            :host {
                display: block;
            }
        `
    ];

    static get properties() {
        return {
            csvData: { type: Array },
            dateRange: { type: Object },
            options: { type: Array },
            selectedOptions: { type: Array },
            activeSelectedStocks: { type: Array },
            dropdownOpen: { type: Boolean },
            disableSearch: { type: Boolean },
            selectedStocks: { type: Array },
            displayFinalData: { type: Array },
            chartData: { type: Array },
            enableCalenderInput: { type: Boolean },
            showError: { type: Boolean }
        };
    }

    constructor() {
        super();
        this.dateRange = {};
        this.dropdownOpen = false;
        this.selectedOptions = [];
        this.selectedStocks = [];
        this.activeSelectedStocks = [];
        this._outsideClickHandler = (e) => this.handleOutSideClick(e);
        this.disableSearch = true;
        this.displayFinalData = [];
        this.chartData = [];
        this._chartInstance = null;
        this.enableCalenderInput = true;
        this.showError = false
    }

    updated(changedProperties) {
        // Re-draw the chart when the chart data actually changes.
        if (changedProperties.has('chartData')) {
            if (this.chartData && this.chartData.length > 0) {
                // Wait for Lit to commit the DOM, then for the browser to do
                // layout (rAF), so the chart container has a non-zero width.
                this.updateComplete.then(() => {
                    requestAnimationFrame(() => this.displayChart());
                });
            }
        }
    }

    firstUpdated() {
        document.addEventListener('click', this._outsideClickHandler);
    }

    disconnectedCallback() {
        super.disconnectedCallback();
        document.removeEventListener('click', this._outsideClickHandler);
    }

    handleOutSideClick(e) {
        const dropdown = this.shadowRoot.querySelector('.dropdown-container');
        if (dropdown && !e.composedPath().includes(dropdown)) {
            this.closeDropdown();
        }
    }

    closeDropdown() {
        this.dropdownOpen = false;
    }

    maxDate() {
        return new Date().toISOString().split('T')[0];
    }

    getDate(e) {
        const inputDate = e.target.value;
        const formattedDate = inputDate.split('-').reverse().join('-');
        this.dateRange = {...this.dateRange, [e.target.name]: formattedDate };
    }

    readFileData(event) {
        const file = event.target.files[0];
        if (!file) return;
        const reader = new FileReader();
        reader.onload = (e) => {
            const csv = e.target.result;
            const rows = csv.split(/\r?\n/);

            // Detect delimiter from the header row
            const firstRow = rows[0] || '';
            const semicolonCount = (firstRow.match(/;/g) || []).length;
            const commaCount = (firstRow.match(/,/g) || []).length;
            const delimiter = semicolonCount > commaCount ? ';' : ',';

            const headers = firstRow.split(delimiter).map((h) => h.trim());

            // FIX: use the same delimiter for the value rows
            const data = rows
                .slice(1)
                .map((row) => {
                    const values = row.split(delimiter);
                    const obj = {};
                    headers.forEach((header, i) => {
                        obj[header] = values[i] !== undefined ? values[i].trim() : '';
                    });
                    return obj;
                })
                .filter((obj) => Object.values(obj).some((v) => v));

            this.csvData = data;
            this.enableCalenderInput = this.csvData.length > 0 ? false : true;
            this.showError = this.csvData.length == 0 ? true : false
        };
        reader.readAsText(file);
    }

    toggleDropdown() {
        this.dropdownOpen = !this.dropdownOpen;
    }

    handleOptionValues(e, id) {
        const startDate = this.dateRange.startDate
        const endDate = this.dateRange.endDate
        if (e.target.checked && startDate && endDate) {
            this.selectedStocks = [...this.selectedStocks, id]
            this.disableSearch = startDate > endDate
        } else {
            this.selectedStocks = this.selectedStocks.filter(selectedId => selectedId !== id)
            if (this.selectedStocks.length == 0) {
                this.disableSearch = true
            }
        }
        // console.log(this.selectedStocks)
    }

    handleSearch() {
        const toTimestamp = (date) => {
            if (!date) return null;
            const parts = date.split(/[-/]/);
            if (parts[0].length === 4) {
                // YYYY-MM-DD
                return new Date(parts[0], parts[1] - 1, parts[2]).getTime();
            }
            // DD-MM-YYYY
            return new Date(parts[2], parts[1] - 1, parts[0]).getTime();
        };

        const startTime = toTimestamp(this.dateRange.startDate);
        const endTime = toTimestamp(this.dateRange.endDate);

        const filteredByDate = (this.csvData || []).filter((item) => {
            if (!item || !item.date || typeof item.date !== 'string') return false;
            const cleanDate = item.date.trim();
            if (cleanDate === '') return false;

            const parts = cleanDate.split(/[-/]/);
            if (parts.length < 3) return false;

            const day = parseInt(parts[0], 10);
            const month = parseInt(parts[1], 10);
            const year = parseInt(parts[2], 10);
            if (isNaN(day) || isNaN(month) || isNaN(year)) return false;

            const itemTime = new Date(year, month - 1, day).getTime();
            const isAfterStart = startTime ? itemTime >= startTime : true;
            const isBeforeEnd = endTime ? itemTime <= endTime : true;
            return isAfterStart && isBeforeEnd;
        });

        const filterByStockId = filteredByDate.filter((item) =>
            this.selectedStocks.includes(item.id_stock)
        );

        // Group by stock id for the table
        const stocks = {};
        filterByStockId.forEach((item) => {
            const id = item.id_stock;
            if (!stocks[id]) stocks[id] = [];
            stocks[id].push(item);
        });

        const results = Object.keys(stocks).map((id) => {
            const data = stocks[id];
            const startPrice = parseFloat(data[0].close);
            const endPrice = parseFloat(data[data.length - 1].close);
            const stockReturn = ((endPrice - startPrice) / startPrice) * 100;
            return {
                id,
                startPrice: isFinite(startPrice) ? startPrice.toFixed(2) : '-',
                endPrice: isFinite(endPrice) ? endPrice.toFixed(2) : '-',
                returnVal: isFinite(stockReturn) ? stockReturn.toFixed(2) : '-'
            };
        });

        // Reassign as new arrays so Lit picks up the change
        this.displayFinalData = results;
        this.chartData = [...filterByStockId];
    }

    clearFilters() {
        this.selectedStocks = [];
        this.dateRange = {};
        this.currentPage = 1;
        this.disableSearch = true;
        this.displayFinalData = [];
        this.chartData = [];
        this.showError = false;

        // Also tear down the existing chart so the placeholder isn't kept
        const container = this.shadowRoot.querySelector('.chart-container');
        if (container) container.innerHTML = '';
        this._chartInstance = null;
        this.requestUpdate()
    }

    displayChart() {
        const container = this.shadowRoot.querySelector('.chart-container');
        if (!container) return;

        // Clear previous chart so we don't stack SVGs on every search
        container.innerHTML = '';

        if (!this.chartData || this.chartData.length === 0) return;

        // 1. Unique sorted labels (CSV dates are DD-MM-YYYY)
        const parseDate = (d) => {
            const [day, month, year] = d.split(/[-/]/).map(Number);
            return new Date(year, month - 1, day);
        };

        const labels = [...new Set(this.chartData.map((i) => i.date))].sort(
            (a, b) => parseDate(a) - parseDate(b)
        );

        // 2. One dataset per unique stock id
        const uniqueStockIds = [...new Set(this.chartData.map((i) => i.id_stock))];

        const datasets = uniqueStockIds.map((id) => {
            const stockName = stockIdentifiers.find((s) => s.id_stock === id);
            return {
                name: stockName ? stockName.name : `Stock ${id}`,
                values: labels.map((label) => {
                    const entry = this.chartData.find(
                        (i) => i.id_stock === id && i.date === label
                    );
                    const v = entry ? parseFloat(entry.close) : null;
                    return isFinite(v) ? v : null;
                })
            };
        });

        // Sanity: bail if there's nothing numeric to plot
        const hasAnyValue = datasets.some((d) => d.values.some((v) => v !== null));
        if (!hasAnyValue) return;

        this._chartInstance = new Chart(container, {
            title: 'Stock Prices',
            data: { labels, datasets },
            type: 'line',
            height: 320,
            colors: ['#6bc537', '#743ee2', '#ff5858', '#ffa00a', '#5e64ff'],
            lineOptions: { regionFill: 0, hideDots: 0 },
            axisOptions: { xAxisMode: 'tick', xIsSeries: 1 },
            truncateLegends: false
        });
    }

    render() {
            return html `
                <div class="container">
                    <h2>NASDAQ Stock Analytics Dashboard</h2>
                    <form>
                        <div id="file-upload">
                            <label for="file">Choose file</label>
                            <input type="file" id="file" name="file" @change=${(e) => this.readFileData(e)} />
                            ${this.showError ? html`<P id="error-message">No data found, please upload the file containing data</P>` : ''}
                        </div>
                        <div>
                            <input type="date" 
                                ?disabled=${this.enableCalenderInput} 
                                name="startDate" 
                                class="dateInput" 
                                max=${this.maxDate()} 
                                value=${this.dateRange.startDate}
                                @change=${(e) => this.getDate(e)} 
                            />
                            <input type="date" 
                                ?disabled=${this.enableCalenderInput} 
                                name="endDate" 
                                class="dateInput" 
                                max=${this.maxDate()} 
                                value=${this.dateRange.startDate}
                                @change=${(e) => this.getDate(e)}
                            />
                            <div class="dropdown-container" @click=${(e) => e.stopPropagation()}>
                                <button type="button" class="dropdown-button" @click=${() => this.toggleDropdown()}>
                                    Select Stocks
                                </button>
                                <div class="dropdown-menu ${this.dropdownOpen ? 'open' : ''}">
                                    ${stockIdentifiers.length
                                        ? stockIdentifiers.map(
                                              (option) => html`
                                                  <label>
                                                      <input
                                                          type="checkbox"
                                                          value="${option.id_stock}"
                                                          .checked=${this.selectedStocks.includes(option.id_stock)}
                                                          @change=${(e) => this.handleOptionValues(e, option.id_stock)}
                                                      />
                                                      ${option.name}
                                                  </label>
                                              `
                                          )
                                        : ''}
                                </div>
                            </div>
                            <button type="button" class="search-button" 
                            style="background-color: ${this.disableSearch ? 'grey' : 'blue'}"
                            @click=${() => this.handleSearch()} 
                            ?disabled=${this.disableSearch}>
                                <span>Analyze Stocks</span>
                            </button>
                                ${this.selectedStocks.length
                                ? html`
                                      <div class="selected-values">
                                          ${this.selectedStocks.map((stockId) => {
                                              const option = stockIdentifiers.find((item) => item.id_stock === stockId);
                                              return html`<div class="selected-item">${option?.name || stockId}</div>`;
                                          })}
                                      </div>
                                      <button type="button" class ="clear-button" @click=${() => this.clearFilters()}>Clear Filters</button>
                                  `
                                : ''}
                        </div>
                    </form>
    
                    ${this.displayFinalData.length > 0
                        ? html`
                              <table>
                                  <thead>
                                      <tr>
                                          <th>Stock ID</th>
                                          <th>Start price</th>
                                          <th>Close price</th>
                                          <th>Return %</th>
                                      </tr>
                                  </thead>
                                  <tbody>
                                      ${this.displayFinalData.map(
                                          (item) => html`
                                              <tr>
                                                  <td>${item.id}</td>
                                                  <td>${item.startPrice}</td>
                                                  <td>${item.endPrice}</td>
                                                  <td>${item.returnVal}</td>
                                              </tr>
                                          `
                                      )}
                                  </tbody>
                              </table>
                          `
                        : ''}
                    <div class="chart-container"></div>
                    <div>
                        <h3>Instruction:</h3> 
                        <ul>
                            <li>Upload the valid csv file and the csv data format should be as: 7458, 6855.13, 6806.87, 6846.61, 11-11-2025</li>
                            <li>Once the file has data and in right format, the input fields will be enabled to select date range and stocks</li>
                            <li>Click on Analyze stock to get the analyzed stocks in a tabular and graphical view</li>
                        </ul>                             
                    </div>
                </div>
            `;
        }
}