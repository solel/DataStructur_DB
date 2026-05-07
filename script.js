const domains = {
  books: {
    table: "Books",
    label: "Library Admin",
    title: "도서관리 페이지",
    status: "도서 관리 테이블 연결됨",
    fields: [
      { key: "title", label: "도서명", type: "text", placeholder: "예: 인공지능 기초" },
      { key: "author", label: "저자", type: "text", placeholder: "예: 정정보" },
      { key: "year", label: "출판연도", type: "number", placeholder: "예: 2022" },
      { key: "copies", label: "보유권수", type: "number", placeholder: "예: 2" },
      { key: "category", label: "분야", type: "text", placeholder: "예: 인공지능" },
    ],
    rows: [
      { id: "B001", title: "모두의 SQL", author: "박데이터", year: 2023, copies: 4, category: "데이터베이스" },
      { id: "B002", title: "웹으로 배우는 DB", author: "이쿼리", year: 2024, copies: 3, category: "데이터베이스" },
      { id: "B003", title: "인공지능 첫걸음", author: "최러닝", year: 2022, copies: 2, category: "인공지능" },
    ],
  },
  students: {
    table: "StudentsList",
    label: "Class Roster",
    title: "학생명단 관리 페이지",
    status: "학생 명단 테이블 연결됨",
    fields: [
      { key: "name", label: "이름", type: "text", placeholder: "예: 김민준" },
      { key: "grade", label: "학년", type: "select", options: ["1학년", "2학년", "3학년"] },
      { key: "club", label: "동아리", type: "text", placeholder: "예: AI탐구반" },
    ],
    rows: [
      { id: 1, name: "김민준", grade: "1학년", club: "AI탐구반" },
      { id: 2, name: "이서연", grade: "2학년", club: "코딩반" },
      { id: 3, name: "박지호", grade: "3학년", club: "로봇반" },
    ],
  },
  store: {
    table: "Products",
    label: "School Store",
    title: "매점 상품 관리 페이지",
    status: "매점 상품 테이블 연결됨",
    fields: [
      { key: "name", label: "상품명", type: "text", placeholder: "예: 삼각김밥" },
      { key: "price", label: "가격", type: "number", placeholder: "예: 1500" },
      { key: "stock", label: "재고수량", type: "number", placeholder: "예: 12" },
    ],
    rows: [
      { id: 1, name: "초코우유", price: 1200, stock: 24 },
      { id: 2, name: "소보로빵", price: 1600, stock: 7 },
      { id: 3, name: "컵라면", price: 1800, stock: 0 },
    ],
  },
};

const originalData = structuredClone(domains);
let currentDomain = "books";
let editingId = null;
let selectedRows = null;

const tabs = document.querySelectorAll(".tab");
const statusPill = document.querySelector("#statusPill");
const domainLabel = document.querySelector("#domainLabel");
const domainTitle = document.querySelector("#domainTitle");
const form = document.querySelector("#recordForm");
const formFields = document.querySelector("#formFields");
const recordId = document.querySelector("#recordId");
const saveButton = document.querySelector("#saveButton");
const cancelButton = document.querySelector("#cancelButton");
const selectAllButton = document.querySelector("#selectAllButton");
const tableHead = document.querySelector("#tableHead");
const tableBody = document.querySelector("#tableBody");
const sqlInput = document.querySelector("#sqlInput");
const runSqlButton = document.querySelector("#runSqlButton");
const sampleButton = document.querySelector("#sampleButton");
const resetButton = document.querySelector("#resetButton");
const messageBox = document.querySelector("#messageBox");

function escapeSql(value) {
  return String(value).replaceAll("'", "''");
}

function formatSqlValue(value) {
  if (value === "" || value === null || value === undefined) return "NULL";
  return Number.isFinite(Number(value)) && String(value).trim() !== "" ? value : `'${escapeSql(value)}'`;
}

function cleanSqlValue(value) {
  const trimmed = value.trim();
  if (/^null$/i.test(trimmed)) return "";
  if (
    (trimmed.startsWith("'") && trimmed.endsWith("'")) ||
    (trimmed.startsWith('"') && trimmed.endsWith('"'))
  ) {
    return trimmed.slice(1, -1).replaceAll("''", "'");
  }
  return Number.isFinite(Number(trimmed)) ? Number(trimmed) : trimmed;
}

function splitSqlList(text) {
  const result = [];
  let current = "";
  let quote = null;

  for (const char of text) {
    if ((char === "'" || char === '"') && quote === null) {
      quote = char;
      current += char;
      continue;
    }
    if (char === quote) {
      quote = null;
      current += char;
      continue;
    }
    if (char === "," && quote === null) {
      result.push(current.trim());
      current = "";
      continue;
    }
    current += char;
  }

  if (current.trim()) result.push(current.trim());
  return result;
}

function splitSqlStatements(text) {
  const result = [];
  let current = "";
  let quote = null;

  for (const char of text) {
    if ((char === "'" || char === '"') && quote === null) {
      quote = char;
      current += char;
      continue;
    }
    if (char === quote) {
      quote = null;
      current += char;
      continue;
    }
    if (char === ";" && quote === null) {
      if (current.trim()) result.push(current.trim());
      current = "";
      continue;
    }
    current += char;
  }

  if (current.trim()) result.push(current.trim());
  return result;
}

function getDomain() {
  return domains[currentDomain];
}

function getDomainByTable(tableName) {
  return Object.entries(domains).find(([, domain]) => domain.table.toLowerCase() === tableName.toLowerCase());
}

function setMessage(text, isError = false) {
  messageBox.textContent = text;
  messageBox.classList.toggle("error", isError);
}

function setSql(text) {
  sqlInput.value = text;
}

function nextId(rows) {
  if (currentDomain === "books") {
    const maxNumber = rows.reduce((max, row) => {
      const match = String(row.id).match(/^B(\d+)$/i);
      return match ? Math.max(max, Number(match[1])) : max;
    }, 0);
    return `B${String(maxNumber + 1).padStart(3, "0")}`;
  }

  return rows.length ? Math.max(...rows.map((row) => Number(row.id))) + 1 : 1;
}

function sameId(left, right) {
  return String(left) === String(right);
}

function renderForm() {
  const domain = getDomain();
  formFields.innerHTML = domain.fields
    .map((field) => {
      if (field.type === "select") {
        return `
          <div class="field">
            <label for="${field.key}">${field.label}</label>
            <select id="${field.key}" name="${field.key}" required>
              ${field.options.map((option) => `<option value="${option}">${option}</option>`).join("")}
            </select>
          </div>
        `;
      }

      return `
        <div class="field">
          <label for="${field.key}">${field.label}</label>
          <input id="${field.key}" name="${field.key}" type="${field.type}" placeholder="${field.placeholder}" required />
        </div>
      `;
    })
    .join("");
}

function renderTable(rows = null) {
  const domain = getDomain();
  const visibleRows = rows || domain.rows;
  const headers = [{ key: "id", label: "ID" }, ...domain.fields, { key: "actions", label: "관리" }];

  tableHead.innerHTML = `<tr>${headers.map((field) => `<th>${field.label}</th>`).join("")}</tr>`;
  tableBody.innerHTML = visibleRows
    .map((row) => {
      const cells = headers
        .map((field) => {
          if (field.key === "actions") {
            return `
              <td>
                <div class="row-actions">
                  <button class="row-button" data-action="edit" data-id="${row.id}" type="button">수정</button>
                  <button class="row-button danger" data-action="delete" data-id="${row.id}" type="button">삭제</button>
                </div>
              </td>
            `;
          }

          const value = row[field.key];
          const content = renderCellContent(field.key, value);
          return `<td>${content}</td>`;
        })
        .join("");
      return `<tr>${cells}</tr>`;
    })
    .join("");
}

function renderCellContent(key, value) {
  if (currentDomain === "store" && key === "stock") {
    return `${value}개 <span class="badge">${getStockStatus(value)}</span>`;
  }

  if (key === "status" || key === "grade") {
    return `<span class="badge">${value}</span>`;
  }

  return value;
}

function getStockStatus(stock) {
  const count = Number(stock);
  if (count <= 0) return "품절";
  if (count < 10) return "부족";
  return "충분";
}

function renderDomain() {
  const domain = getDomain();
  domainLabel.textContent = domain.label;
  domainTitle.textContent = domain.title;
  statusPill.textContent = domain.status;
  renderForm();
  renderTable(selectedRows);
  clearForm();
}

function clearForm() {
  form.reset();
  recordId.value = "";
  editingId = null;
  saveButton.textContent = "추가하기";
}

function readFormValues() {
  const domain = getDomain();
  return Object.fromEntries(
    domain.fields.map((field) => {
      const input = form.elements[field.key];
      return [field.key, field.type === "number" ? Number(input.value) : input.value.trim()];
    }),
  );
}

function makeInsertSql(values) {
  const domain = getDomain();
  if (currentDomain === "books") {
    const id = values.id || nextId(domain.rows);
    const valueText = [id, ...domain.fields.map((field) => values[field.key])].map(formatSqlValue).join(", ");
    return `INSERT INTO ${domain.table} VALUES (${valueText});`;
  }

  const columns = domain.fields.map((field) => field.key).join(", ");
  const valueText = domain.fields.map((field) => formatSqlValue(values[field.key])).join(", ");
  return `INSERT INTO ${domain.table} (${columns}) VALUES (${valueText});`;
}

function makeUpdateSql(id, values) {
  const domain = getDomain();
  const setText = domain.fields.map((field) => `${field.key}=${formatSqlValue(values[field.key])}`).join(", ");
  return `UPDATE ${domain.table} SET ${setText} WHERE id=${formatSqlValue(id)};`;
}

function makeDeleteSql(id) {
  return `DELETE FROM ${getDomain().table} WHERE id=${formatSqlValue(id)};`;
}

function makeSelectSql() {
  return `SELECT * FROM ${getDomain().table};`;
}

function makeSampleValues() {
  const domain = getDomain();
  const examples = {
    id: "B005",
    title: "인공지능 기초",
    author: "정정보",
    year: 2022,
    copies: 2,
    category: "인공지능",
    status: "대출가능",
    name: currentDomain === "students" ? "한수빈" : "삼각김밥",
    grade: "1학년",
    club: "AI탐구반",
    price: 1500,
    stock: 12,
  };

  return Object.fromEntries(
    domain.fields.map((field) => [
      field.key,
      examples[field.key] ?? (field.type === "number" ? 1000 : field.options ? field.options[0] : `${field.label} 예시`),
    ]),
  );
}

function switchDomain(domainKey) {
  currentDomain = domainKey;
  selectedRows = null;
  tabs.forEach((tab) => tab.classList.toggle("is-active", tab.dataset.domain === domainKey));
  setSql(makeSelectSql());
  renderDomain();
  setMessage(`${getDomain().title}로 전환했습니다. SELECT문으로 전체 데이터를 조회할 수 있어요.`);
}

function runSelect(sql) {
  const match = sql.match(/^select\s+\*\s+from\s+([a-z_]+)(?:\s+where\s+([a-z_]+)\s*=\s*('[^']+'|"[^"]+"|[가-힣a-z0-9_\s-]+))?\s*;?$/i);
  if (!match) throw new Error("SELECT는 SELECT * FROM 테이블명; 또는 SELECT * FROM 테이블명 WHERE 열='값'; 형태로 입력해 주세요.");

  const [, table, column, value] = match;
  const found = getDomainByTable(table);
  if (!found) throw new Error(`${table} 테이블은 이 실습에 없습니다.`);

  const [domainKey, domain] = found;
  if (domainKey !== currentDomain) switchDomain(domainKey);
  const targetValue = value ? cleanSqlValue(value) : null;
  selectedRows = column ? domain.rows.filter((row) => sameId(row[column], targetValue)) : null;
  renderTable(selectedRows);
  setMessage(column ? `${column} 값이 ${targetValue}인 행을 조회했습니다.` : `${domain.title}의 전체 행을 조회했습니다.`);
}

function runInsert(sql) {
  const match = sql.match(/^insert\s+into\s+([a-z_]+)(?:\s*\((.+)\))?\s*values\s*\((.+)\)\s*;?$/i);
  if (!match) throw new Error("INSERT는 INSERT INTO 테이블명 VALUES ('값1', '값2'); 형태로 입력해 주세요.");

  const [, table, columnText, valueText] = match;
  const found = getDomainByTable(table);
  if (!found) throw new Error(`${table} 테이블은 이 실습에 없습니다.`);

  const [domainKey, domain] = found;
  if (domainKey !== currentDomain) switchDomain(domainKey);

  const values = splitSqlList(valueText).map(cleanSqlValue);
  const columns = columnText
    ? splitSqlList(columnText).map((column) => column.trim())
    : ["id", ...domain.fields.map((field) => field.key)];
  if (columns.length !== values.length) throw new Error("열의 개수와 값의 개수가 같아야 합니다.");

  const row = { id: nextId(domain.rows) };
  columns.forEach((column, index) => {
    row[column] = values[index];
  });
  domain.fields.forEach((field) => {
    if (!(field.key in row)) row[field.key] = "";
  });

  if (domain.rows.some((item) => sameId(item.id, row.id))) {
    throw new Error(`id=${row.id}은 이미 존재합니다. 기본키는 중복될 수 없습니다.`);
  }

  domain.rows.push(row);
  selectedRows = null;
  renderTable();
  setMessage(columnText ? `새 행을 추가했습니다. 자동으로 id=${row.id}이 부여되었습니다.` : `새 행을 추가했습니다. id=${row.id}이 저장되었습니다.`);
}

function runUpdate(sql) {
  const match = sql.match(/^update\s+([a-z_]+)\s+set\s+(.+)\s+where\s+id\s*=\s*('[^']+'|"[^"]+"|[a-z0-9_-]+)\s*;?$/i);
  if (!match) throw new Error("UPDATE는 UPDATE 테이블명 SET 열='값' WHERE id='값'; 형태로 입력해 주세요.");

  const [, table, setText, id] = match;
  const found = getDomainByTable(table);
  if (!found) throw new Error(`${table} 테이블은 이 실습에 없습니다.`);

  const [domainKey, domain] = found;
  if (domainKey !== currentDomain) switchDomain(domainKey);

  const targetId = cleanSqlValue(id);
  const row = domain.rows.find((item) => sameId(item.id, targetId));
  if (!row) throw new Error(`id=${targetId}인 행을 찾을 수 없습니다.`);

  splitSqlList(setText).forEach((pair) => {
    const [column, ...rest] = pair.split("=");
    if (!column || !rest.length) throw new Error("SET에는 열=값 형태를 사용해 주세요.");
    row[column.trim()] = cleanSqlValue(rest.join("="));
  });

  selectedRows = null;
  renderTable();
  setMessage(`id=${targetId} 행을 수정했습니다.`);
}

function runDelete(sql) {
  const match = sql.match(/^delete\s+from\s+([a-z_]+)\s+where\s+id\s*=\s*('[^']+'|"[^"]+"|[a-z0-9_-]+)\s*;?$/i);
  if (!match) throw new Error("DELETE는 DELETE FROM 테이블명 WHERE id='값'; 형태로 입력해 주세요.");

  const [, table, id] = match;
  const found = getDomainByTable(table);
  if (!found) throw new Error(`${table} 테이블은 이 실습에 없습니다.`);

  const [domainKey, domain] = found;
  if (domainKey !== currentDomain) switchDomain(domainKey);

  const targetId = cleanSqlValue(id);
  const before = domain.rows.length;
  domain.rows = domain.rows.filter((row) => !sameId(row.id, targetId));
  if (domain.rows.length === before) throw new Error(`id=${targetId}인 행을 찾을 수 없습니다.`);

  selectedRows = null;
  renderTable();
  setMessage(`id=${targetId} 행을 삭제했습니다.`);
}

function runSql() {
  const statements = splitSqlStatements(sqlInput.value);
  if (!statements.length) return;

  try {
    statements.forEach((sql) => {
    if (/^select/i.test(sql)) runSelect(sql);
    else if (/^insert/i.test(sql)) runInsert(sql);
    else if (/^update/i.test(sql)) runUpdate(sql);
    else if (/^delete/i.test(sql)) runDelete(sql);
    else throw new Error("SELECT, INSERT, UPDATE, DELETE 중 하나로 시작하는 SQL만 실행할 수 있습니다.");
    });

    if (statements.length > 1) {
      setMessage(`SQL ${statements.length}개를 순서대로 실행했습니다.`);
    }
  } catch (error) {
    setMessage(error.message, true);
  }
}

function resetData() {
  for (const key of Object.keys(domains)) {
    domains[key].rows = structuredClone(originalData[key].rows);
  }
  selectedRows = null;
  setSql(makeSelectSql());
  renderDomain();
  setMessage("처음 예시 데이터로 되돌렸습니다.");
}

tabs.forEach((tab) => {
  tab.addEventListener("click", () => switchDomain(tab.dataset.domain));
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const domain = getDomain();
  const values = readFormValues();

  if (editingId) {
    const row = domain.rows.find((item) => sameId(item.id, editingId));
    Object.assign(row, values);
    setSql(makeUpdateSql(editingId, values));
    setMessage(`수정 버튼으로 UPDATE문을 만들고 id=${editingId} 행에 반영했습니다.`);
  } else {
    const row = { id: nextId(domain.rows), ...values };
    domain.rows.push(row);
    setSql(makeInsertSql(row));
    setMessage("추가 버튼으로 INSERT문을 만들고 새 행에 반영했습니다.");
  }

  selectedRows = null;
  renderTable();
  clearForm();
});

tableBody.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;

  const domain = getDomain();
  const id = button.dataset.id;
  const row = domain.rows.find((item) => sameId(item.id, id));
  if (!row) return;

  if (button.dataset.action === "edit") {
    editingId = id;
    recordId.value = id;
    domain.fields.forEach((field) => {
      form.elements[field.key].value = row[field.key];
    });
    saveButton.textContent = "수정 저장";
    setSql(makeUpdateSql(id, readFormValues()));
    setMessage("수정할 값을 입력창에서 바꾼 뒤 저장하면 UPDATE문이 완성됩니다.");
  }

  if (button.dataset.action === "delete") {
    domain.rows = domain.rows.filter((item) => !sameId(item.id, id));
    selectedRows = null;
    setSql(makeDeleteSql(id));
    renderTable();
    clearForm();
    setMessage("삭제 버튼으로 DELETE문을 만들고 행을 삭제했습니다.");
  }
});

cancelButton.addEventListener("click", () => {
  clearForm();
  setMessage("입력칸을 비웠습니다.");
});

selectAllButton.addEventListener("click", () => {
  selectedRows = null;
  setSql(makeSelectSql());
  renderTable();
  setMessage("전체 조회 버튼으로 SELECT문을 만들었습니다.");
});

runSqlButton.addEventListener("click", runSql);
resetButton.addEventListener("click", resetData);

sampleButton.addEventListener("click", () => {
  setSql(makeInsertSql(makeSampleValues()));
  setMessage("현재 테이블에 맞는 INSERT 예시를 넣었습니다. SQL 실행을 눌러 반영해 보세요.");
});

renderDomain();
