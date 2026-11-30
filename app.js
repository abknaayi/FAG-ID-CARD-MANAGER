// ======================================
// FAG OF JIBWIS - ID FORM MANAGER
// ======================================

import {
  initializeApp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";

import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";

import {
  getFirestore,
  collection,
  addDoc,
  getDocs,
  doc,
  updateDoc,
  deleteDoc,
  query,
  orderBy
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";


// ======================================
// 1. FIREBASE CONFIGURATION
// ======================================

// Insert your existing Firebase configuration here.
// Do not create a new Firebase project.

const firebaseConfig = {
  apiKey: "AIzaSyDE4EBEQfs5IvGHFfvsJ7IwaCPkWHXjbBw",
  authDomain: "fag-id.firebaseapp.com",
  projectId: "fag-id",
  storageBucket: "fag-id.firebasestorage.app",
  messagingSenderId: "972767913044",
  appId: "1:972767913044:web:addb5ba0c5e3424164b9c1"
};


// Administrator UID from Firebase Authentication
const ADMIN_UID = "8rnFo3LAQJN62zWfQ6TCsyTq63T2";


// ======================================
// 2. INITIALIZE FIREBASE
// ======================================

const app = initializeApp(firebaseConfig);

const auth = getAuth(app);

const db = getFirestore(app);

const $ = selector => document.querySelector(selector);

let members = [];

let editingId = null;


// ======================================
// 3. ERROR HANDLING
// ======================================

function friendly(error) {

  const errors = {
    "auth/invalid-credential":
      "Incorrect email or password.",

    "auth/user-not-found":
      "Administrator account not found.",

    "auth/wrong-password":
      "Incorrect password.",

    "auth/too-many-requests":
      "Too many attempts. Try again later.",

    "auth/network-request-failed":
      "Check your internet connection.",

    "permission-denied":
      "Access denied. Check Firebase security rules.",

    "unavailable":
      "Firebase unavailable. Check your connection."
  };

  return errors[error?.code] ||
    error?.message ||
    "Something went wrong.";
}


// ======================================
// 4. HTML ESCAPING
// ======================================

function escapeHtml(value) {

  return String(value ?? "").replace(
    /[&<>"']/g,

    character => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[character]
  );

}


// ======================================
// 5. LOGIN INTERFACE
// ======================================

function showLogin(message = "") {

  $("#loginView").classList.remove("hidden");

  $("#appView").classList.add("hidden");

  $("#logoutBtn").classList.add("hidden");

  $("#loginMessage").textContent = message;

}


function showDashboard() {

  $("#loginView").classList.add("hidden");

  $("#appView").classList.remove("hidden");

  $("#logoutBtn").classList.remove("hidden");

}


// ======================================
// 6. ADMIN LOGIN
// ======================================

$("#loginForm").addEventListener(
  "submit",
  async event => {

    event.preventDefault();

    const button = event.currentTarget.querySelector(
      "button[type='submit']"
    );

    button.disabled = true;

    $("#loginMessage").textContent = "Signing in...";

    try {

      await signInWithEmailAndPassword(
        auth,
        $("#email").value.trim(),
        $("#password").value
      );

    } catch (error) {

      showLogin(friendly(error));

    } finally {

      button.disabled = false;

    }

  }
);


// ======================================
// 7. LOGOUT
// ======================================

$("#logoutBtn").addEventListener(
  "click",
  async () => {

    try {

      await signOut(auth);

    } catch (error) {

      alert(friendly(error));

    }

  }
);


// ======================================
// 8. AUTHENTICATION STATE
// ======================================

onAuthStateChanged(auth, async user => {

  if (!user) {

    showLogin("");

    return;

  }

  if (!ADMIN_UID || ADMIN_UID === "YOUR_ADMIN_UID") {

    showLogin("Administrator UID is not configured.");

    await signOut(auth);

    return;

  }

  if (user.uid !== ADMIN_UID) {

    showLogin("Unauthorized administrator account.");

    await signOut(auth);

    return;

  }

  showDashboard();

  try {

    await loadMembers();

  } catch (error) {

    console.error(error);

    $("#membersBody").innerHTML = `
      <tr>
        <td colspan="5">
          ${escapeHtml(friendly(error))}
        </td>
      </tr>
    `;

  }

});


// ======================================
// 9. LOAD REGISTERED MEMBERS
// ======================================

async function loadMembers() {

  $("#membersBody").innerHTML = `
    <tr>
      <td colspan="5">Loading members...</td>
    </tr>
  `;

  const snapshot = await getDocs(
    query(
      collection(db, "members"),
      orderBy("createdAt", "desc")
    )
  );

  members = snapshot.docs.map(item => ({
    id: item.id,
    ...item.data()
  }));

  renderMembers();

}


// ======================================
// 10. DISPLAY MEMBERS
// ======================================

function renderMembers() {

  const search = $("#searchInput").value
    .trim()
    .toLowerCase();

  const filtered = members.filter(member => {

    return [
      member.fullName,
      member.formNo,
      member.idCardNo
    ].some(value =>
      String(value || "").toLowerCase().includes(search)
    );

  });

  if (!filtered.length) {

    $("#membersBody").innerHTML = `
      <tr>
        <td colspan="5">No matching members found.</td>
      </tr>
    `;

    return;

  }

  $("#membersBody").innerHTML = filtered.map(member => `

    <tr>

      <td>${escapeHtml(member.fullName)}</td>

      <td>${escapeHtml(member.idCardNo)}</td>

      <td>${escapeHtml(member.division)}</td>

      <td>${escapeHtml(member.phone)}</td>

      <td class="actions">

        <button
          type="button"
          data-edit="${escapeHtml(member.id)}">
          Edit
        </button>

        <button
          type="button"
          data-export="${escapeHtml(member.id)}">
          Export ID Form
        </button>

        <button
          type="button"
          class="delete"
          data-delete="${escapeHtml(member.id)}">
          Delete
        </button>

      </td>

    </tr>

  `).join("");

}


$("#searchInput").addEventListener(
  "input",
  renderMembers
);


// ======================================
// 11. NEW MEMBER
// ======================================

$("#newBtn").addEventListener("click", () => {

  showForm();

});


function showForm(member = null) {

  editingId = member?.id || null;

  const form = $("#memberForm");

  form.reset();

  $("#formHeading").textContent =
    editingId ? "Edit member" : "New member registration";

  $("#saveBtn").textContent =
    editingId ? "Update member" : "Save member";

  if (member) {

    const fields = [
      "formNo",
      "idCardNo",
      "fullName",
      "rank",
      "detachment",
      "division",
      "state",
      "nationality",
      "phone",
      "occupation",
      "dob",
      "bloodGroup",
      "nin",
      "votersCard"
    ];

    fields.forEach(name => {

      if (form.elements[name]) {

        form.elements[name].value =
          member[name] ?? "";

      }

    });

  }

  $("#formMessage").textContent = "";

  $("#formCard").classList.remove("hidden");

  $("#formCard").scrollIntoView({
    behavior: "smooth",
    block: "start"
  });

}


// ======================================
// 12. CANCEL FORM
// ======================================

$("#cancelBtn").addEventListener("click", () => {

  $("#memberForm").reset();

  $("#formCard").classList.add("hidden");

  $("#formMessage").textContent = "";

  editingId = null;

});


// ======================================
// 13. SAVE MEMBER
// ======================================

$("#memberForm").addEventListener(
  "submit",
  async event => {

    event.preventDefault();

    const form = event.currentTarget;

    const data = Object.fromEntries(
      new FormData(form).entries()
    );

    // Never save browser File objects in Firestore.
    delete data.passport;

    const required = [
      "formNo",
      "idCardNo",
      "fullName",
      "rank",
      "detachment",
      "division",
      "state",
      "nationality",
      "phone",
      "occupation",
      "dob",
      "bloodGroup"
    ];

    if (required.some(key =>
      !String(data[key] || "").trim()
    )) {

      $("#formMessage").textContent =
        "Complete all required fields.";

      return;

    }

    if (!/^\d{11}$/.test(data.phone)) {

      $("#formMessage").textContent =
        "Phone number must contain 11 digits.";

      return;

    }

    if (data.nin && !/^\d{11}$/.test(data.nin)) {

      $("#formMessage").textContent =
        "NIN must contain 11 digits or be left blank.";

      return;

    }

    $("#saveBtn").disabled = true;

    $("#formMessage").textContent =
      "Saving record...";

    try {

      const record = {

        ...data,

        passportURL: "",

        passportPath: "",

        updatedAt: new Date().toISOString()

      };

      if (editingId) {

        await updateDoc(
          doc(db, "members", editingId),
          record
        );

      } else {

        await addDoc(
          collection(db, "members"),
          {
            ...record,
            createdAt: new Date().toISOString()
          }
        );

      }

      $("#formMessage").textContent =
        "Member saved successfully.";

      form.reset();

      $("#formCard").classList.add("hidden");

      editingId = null;

      await loadMembers();

    } catch (error) {

      console.error(error);

      $("#formMessage").textContent =
        friendly(error);

    } finally {

      $("#saveBtn").disabled = false;

    }

  }
);


// ======================================
// 14. EDIT / DELETE / EXPORT
// ======================================

$("#membersBody").addEventListener(
  "click",
  async event => {

    const button = event.target.closest("button");

    if (!button) return;

    const id =
      button.dataset.edit ||
      button.dataset.export ||
      button.dataset.delete;

    const member = members.find(item => item.id === id);

    if (!member) return;

    if (button.dataset.edit) {

      showForm(member);

      return;

    }

    if (button.dataset.export) {

      try {

        await exportForm(member);

      } catch (error) {

        console.error(error);

        alert("Export failed: " + friendly(error));

      }

      return;

    }

    if (button.dataset.delete) {

      if (!confirm(
        `Delete ${member.fullName}'s record permanently?`
      )) return;

      button.disabled = true;

      try {

        await deleteDoc(
          doc(db, "members", member.id)
        );

        await loadMembers();

      } catch (error) {

        alert(friendly(error));

        button.disabled = false;

      }

    }

  }
);


/// ======================================
// 15. EXPORT PROFESSIONALLY GENERATED ID FORM
// ======================================

async function exportForm(member) {

  const canvas = document.createElement("canvas");

  canvas.width = 1200;
  canvas.height = 1600;

  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("Could not create export canvas.");
  }

  // Background
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 1200, 1600);

  // Outer border
  ctx.strokeStyle = "#173b63";
  ctx.lineWidth = 8;
  ctx.strokeRect(25, 25, 1150, 1550);

  ctx.strokeStyle = "#c6a45c";
  ctx.lineWidth = 2;
  ctx.strokeRect(38, 38, 1124, 1524);

  // Text helper
  function text(value, x, y, size = 27, bold = false) {

    ctx.font = `${bold ? "bold" : "normal"} ${size}px Arial`;

    ctx.fillStyle = "#172b42";

    ctx.textAlign = "left";

    ctx.textBaseline = "middle";

    ctx.fillText(
      String(value || ""),
      x,
      y,
      650
    );
  }

  // Centered text
  function centerText(value, x, y, size, color, bold = false) {

    ctx.font = `${bold ? "bold" : "normal"} ${size}px Arial`;

    ctx.fillStyle = color;

    ctx.textAlign = "center";

    ctx.textBaseline = "middle";

    ctx.fillText(String(value), x, y);
  }

  // Header
  centerText(
    "FAG OF JIBWIS",
    600,
    105,
    64,
    "#173b63",
    true
  );

  centerText(
    "NATIONAL ID CARD FORM",
    600,
    165,
    34,
    "#a17b35",
    true
  );

  ctx.strokeStyle = "#c6a45c";
  ctx.lineWidth = 3;

  ctx.beginPath();
  ctx.moveTo(100, 215);
  ctx.lineTo(1100, 215);
  ctx.stroke();

  // Passport placeholder
  ctx.strokeStyle = "#173b63";
  ctx.lineWidth = 3;
  ctx.strokeRect(75, 260, 245, 290);

  centerText(
    "PASSPORT",
    197,
    390,
    27,
    "#173b63",
    true
  );

  // Form numbers
  text("FORM NO.", 390, 285, 27, true);
  text(member.formNo, 600, 285, 29);

  text("ID CARD NO.", 390, 365, 27, true);
  text(member.idCardNo, 600, 365, 29);

  // Separator
  ctx.strokeStyle = "#d6dce3";
  ctx.lineWidth = 2;

  ctx.beginPath();
  ctx.moveTo(75, 590);
  ctx.lineTo(1125, 590);
  ctx.stroke();

  // Field helper
  function field(label, value, y) {

    text(label, 90, y, 25, true);

    ctx.strokeStyle = "#8c9aaa";
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.moveTo(380, y + 27);
    ctx.lineTo(1100, y + 27);
    ctx.stroke();

    ctx.font = "normal 26px Arial";
    ctx.fillStyle = "#111111";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";

    ctx.fillText(
      String(value || ""),
      390,
      y,
      690
    );
  }

  // Member information
  field("FULL NAME:", member.fullName, 640);

  field("RANK:", member.rank, 720);

  field("DETACHMENT:", member.detachment, 800);

  field("DIVISION:", member.division, 880);

  field("STATE:", member.state, 960);

  field("NATIONALITY:", member.nationality, 1040);

  field("OCCUPATION:", member.occupation, 1200);

  field("VOTERS CARD NO.:", member.votersCard, 1460);

  // Phone number
  text("PHONE NUMBER:", 90, 1120, 25, true);

  function drawBoxes(value, x, y, count, boxWidth, boxHeight) {

    const digits = String(value || "")
      .replace(/\D/g, "")
      .slice(0, count);

    ctx.strokeStyle = "#173b63";
    ctx.lineWidth = 2;

    for (let i = 0; i < count; i++) {

      const bx = x + i * boxWidth;

      ctx.strokeRect(bx, y, boxWidth, boxHeight);

      if (digits[i]) {

        centerText(
          digits[i],
          bx + boxWidth / 2,
          y + boxHeight / 2,
          24,
          "#111111"
        );

      }

    }

  }

  drawBoxes(member.phone, 390, 1085, 11, 55, 55);

  // Date of birth
  text("DATE OF BIRTH:", 90, 1290, 25, true);

  const parts = String(member.dob || "").split("-");

  const dob = parts.length === 3
    ? parts[2] + parts[1] + parts[0]
    : "";

  drawBoxes(dob, 390, 1260, 8, 65, 55);

  // Blood group
  text("BLOOD GROUP:", 90, 1380, 25, true);

  ctx.strokeStyle = "#173b63";
  ctx.lineWidth = 2;
  ctx.strokeRect(390, 1350, 220, 65);

  centerText(
    member.bloodGroup || "",
    500,
    1383,
    28,
    "#111111",
    true
  );

  // NIN number
  text("NIN NUMBER:", 90, 1510, 25, true);

  drawBoxes(member.nin, 390, 1480, 11, 55, 55);

  // Footer
  centerText(
    "BIDA DIVISION",
    600,
    1540,
    22,
    "#173b63",
    true
  );

  // Download
  const safeId = String(member.idCardNo || "member")
    .replace(/[^a-z0-9_-]/gi, "_");

  const link = document.createElement("a");

  link.download = `JIBWIS-ID-Form-${safeId}.png`;

  link.href = canvas.toDataURL("image/png");

  link.click();

  }
// ======================================
// 15. EXPORT PROFESSIONALLY GENERATED ID FORM
// ======================================

async function exportForm(member) {

  const canvas = document.createElement("canvas");

  canvas.width = 1200;
  canvas.height = 1600;

  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("Could not create export canvas.");
  }

  // Background
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 1200, 1600);

  // Outer border
  ctx.strokeStyle = "#173b63";
  ctx.lineWidth = 8;
  ctx.strokeRect(25, 25, 1150, 1550);

  ctx.strokeStyle = "#c6a45c";
  ctx.lineWidth = 2;
  ctx.strokeRect(38, 38, 1124, 1524);

  // Text helper
  function text(value, x, y, size = 27, bold = false) {

    ctx.font = `${bold ? "bold" : "normal"} ${size}px Arial`;

    ctx.fillStyle = "#172b42";

    ctx.textAlign = "left";

    ctx.textBaseline = "middle";

    ctx.fillText(
      String(value || ""),
      x,
      y,
      650
    );
  }

  // Centered text
  function centerText(value, x, y, size, color, bold = false) {

    ctx.font = `${bold ? "bold" : "normal"} ${size}px Arial`;

    ctx.fillStyle = color;

    ctx.textAlign = "center";

    ctx.textBaseline = "middle";

    ctx.fillText(String(value), x, y);
  }

  // Header
  centerText(
    "FAG OF JIBWIS",
    600,
    105,
    64,
    "#173b63",
    true
  );

  centerText(
    "NATIONAL ID CARD FORM",
    600,
    165,
    34,
    "#a17b35",
    true
  );

  ctx.strokeStyle = "#c6a45c";
  ctx.lineWidth = 3;

  ctx.beginPath();
  ctx.moveTo(100, 215);
  ctx.lineTo(1100, 215);
  ctx.stroke();

  // Passport placeholder
  ctx.strokeStyle = "#173b63";
  ctx.lineWidth = 3;
  ctx.strokeRect(75, 260, 245, 290);

  centerText(
    "PASSPORT",
    197,
    390,
    27,
    "#173b63",
    true
  );

  // Form numbers
  text("FORM NO.", 390, 285, 27, true);
  text(member.formNo, 600, 285, 29);

  text("ID CARD NO.", 390, 365, 27, true);
  text(member.idCardNo, 600, 365, 29);

  // Separator
  ctx.strokeStyle = "#d6dce3";
  ctx.lineWidth = 2;

  ctx.beginPath();
  ctx.moveTo(75, 590);
  ctx.lineTo(1125, 590);
  ctx.stroke();

  // Field helper
  function field(label, value, y) {

    text(label, 90, y, 25, true);

    ctx.strokeStyle = "#8c9aaa";
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.moveTo(380, y + 27);
    ctx.lineTo(1100, y + 27);
    ctx.stroke();

    ctx.font = "normal 26px Arial";
    ctx.fillStyle = "#111111";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";

    ctx.fillText(
      String(value || ""),
      390,
      y,
      690
    );
  }

  // Member information
  field("FULL NAME:", member.fullName, 640);

  field("RANK:", member.rank, 720);

  field("DETACHMENT:", member.detachment, 800);

  field("DIVISION:", member.division, 880);

  field("STATE:", member.state, 960);

  field("NATIONALITY:", member.nationality, 1040);

  field("OCCUPATION:", member.occupation, 1200);

  field("VOTERS CARD NO.:", member.votersCard, 1460);

  // Phone number
  text("PHONE NUMBER:", 90, 1120, 25, true);

  function drawBoxes(value, x, y, count, boxWidth, boxHeight) {

    const digits = String(value || "")
      .replace(/\D/g, "")
      .slice(0, count);

    ctx.strokeStyle = "#173b63";
    ctx.lineWidth = 2;

    for (let i = 0; i < count; i++) {

      const bx = x + i * boxWidth;

      ctx.strokeRect(bx, y, boxWidth, boxHeight);

      if (digits[i]) {

        centerText(
          digits[i],
          bx + boxWidth / 2,
          y + boxHeight / 2,
          24,
          "#111111"
        );

      }

    }

  }

  drawBoxes(member.phone, 390, 1085, 11, 55, 55);

  // Date of birth
  text("DATE OF BIRTH:", 90, 1290, 25, true);

  const parts = String(member.dob || "").split("-");

  const dob = parts.length === 3
    ? parts[2] + parts[1] + parts[0]
    : "";

  drawBoxes(dob, 390, 1260, 8, 65, 55);

  // Blood group
  text("BLOOD GROUP:", 90, 1380, 25, true);

  ctx.strokeStyle = "#173b63";
  ctx.lineWidth = 2;
  ctx.strokeRect(390, 1350, 220, 65);

  centerText(
    member.bloodGroup || "",
    500,
    1383,
    28,
    "#111111",
    true
  );

  // NIN number
  text("NIN NUMBER:", 90, 1510, 25, true);

  drawBoxes(member.nin, 390, 1480, 11, 55, 55);

  // Footer
  centerText(
    "BIDA DIVISION",
    600,
    1540,
    22,
    "#173b63",
    true
  );

  // Download
  const safeId = String(member.idCardNo || "member")
    .replace(/[^a-z0-9_-]/gi, "_");

  const link = document.createElement("a");

  link.download = `JIBWIS-ID-Form-${safeId}.png`;

  link.href = canvas.toDataURL("image/png");

  link.click();

      }
// ======================================
// 15. EXPORT PROFESSIONALLY GENERATED ID FORM
// ======================================

async function exportForm(member) {

  const canvas = document.createElement("canvas");

  canvas.width = 1200;
  canvas.height = 1600;

  const ctx = canvas.getContext("2d");

  if (!ctx) {
    throw new Error("Could not create export canvas.");
  }

  // Background
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 1200, 1600);

  // Outer border
  ctx.strokeStyle = "#173b63";
  ctx.lineWidth = 8;
  ctx.strokeRect(25, 25, 1150, 1550);

  ctx.strokeStyle = "#c6a45c";
  ctx.lineWidth = 2;
  ctx.strokeRect(38, 38, 1124, 1524);

  // Text helper
  function text(value, x, y, size = 27, bold = false) {

    ctx.font = `${bold ? "bold" : "normal"} ${size}px Arial`;

    ctx.fillStyle = "#172b42";

    ctx.textAlign = "left";

    ctx.textBaseline = "middle";

    ctx.fillText(
      String(value || ""),
      x,
      y,
      650
    );
  }

  // Centered text
  function centerText(value, x, y, size, color, bold = false) {

    ctx.font = `${bold ? "bold" : "normal"} ${size}px Arial`;

    ctx.fillStyle = color;

    ctx.textAlign = "center";

    ctx.textBaseline = "middle";

    ctx.fillText(String(value), x, y);
  }

  // Header
  centerText(
    "FAG OF JIBWIS",
    600,
    105,
    64,
    "#173b63",
    true
  );

  centerText(
    "NATIONAL ID CARD FORM",
    600,
    165,
    34,
    "#a17b35",
    true
  );

  ctx.strokeStyle = "#c6a45c";
  ctx.lineWidth = 3;

  ctx.beginPath();
  ctx.moveTo(100, 215);
  ctx.lineTo(1100, 215);
  ctx.stroke();

  // Passport placeholder
  ctx.strokeStyle = "#173b63";
  ctx.lineWidth = 3;
  ctx.strokeRect(75, 260, 245, 290);

  centerText(
    "PASSPORT",
    197,
    390,
    27,
    "#173b63",
    true
  );

  // Form numbers
  text("FORM NO.", 390, 285, 27, true);
  text(member.formNo, 600, 285, 29);

  text("ID CARD NO.", 390, 365, 27, true);
  text(member.idCardNo, 600, 365, 29);

  // Separator
  ctx.strokeStyle = "#d6dce3";
  ctx.lineWidth = 2;

  ctx.beginPath();
  ctx.moveTo(75, 590);
  ctx.lineTo(1125, 590);
  ctx.stroke();

  // Field helper
  function field(label, value, y) {

    text(label, 90, y, 25, true);

    ctx.strokeStyle = "#8c9aaa";
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.moveTo(380, y + 27);
    ctx.lineTo(1100, y + 27);
    ctx.stroke();

    ctx.font = "normal 26px Arial";
    ctx.fillStyle = "#111111";
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";

    ctx.fillText(
      String(value || ""),
      390,
      y,
      690
    );
  }

  // Member information
  field("FULL NAME:", member.fullName, 640);

  field("RANK:", member.rank, 720);

  field("DETACHMENT:", member.detachment, 800);

  field("DIVISION:", member.division, 880);

  field("STATE:", member.state, 960);

  field("NATIONALITY:", member.nationality, 1040);

  field("OCCUPATION:", member.occupation, 1200);

  field("VOTERS CARD NO.:", member.votersCard, 1460);

  // Phone number
  text("PHONE NUMBER:", 90, 1120, 25, true);

  function drawBoxes(value, x, y, count, boxWidth, boxHeight) {

    const digits = String(value || "")
      .replace(/\D/g, "")
      .slice(0, count);

    ctx.strokeStyle = "#173b63";
    ctx.lineWidth = 2;

    for (let i = 0; i < count; i++) {

      const bx = x + i * boxWidth;

      ctx.strokeRect(bx, y, boxWidth, boxHeight);

      if (digits[i]) {

        centerText(
          digits[i],
          bx + boxWidth / 2,
          y + boxHeight / 2,
          24,
          "#111111"
        );

      }

    }

  }

  drawBoxes(member.phone, 390, 1085, 11, 55, 55);

  // Date of birth
  text("DATE OF BIRTH:", 90, 1290, 25, true);

  const parts = String(member.dob || "").split("-");

  const dob = parts.length === 3
    ? parts[2] + parts[1] + parts[0]
    : "";

  drawBoxes(dob, 390, 1260, 8, 65, 55);

  // Blood group
  text("BLOOD GROUP:", 90, 1380, 25, true);

  ctx.strokeStyle = "#173b63";
  ctx.lineWidth = 2;
  ctx.strokeRect(390, 1350, 220, 65);

  centerText(
    member.bloodGroup || "",
    500,
    1383,
    28,
    "#111111",
    true
  );

  // NIN number
  text("NIN NUMBER:", 90, 1510, 25, true);

  drawBoxes(member.nin, 390, 1480, 11, 55, 55);

  // Footer
  centerText(
    "BIDA DIVISION",
    600,
    1540,
    22,
    "#173b63",
    true
  );

  // Download
  const safeId = String(member.idCardNo || "member")
    .replace(/[^a-z0-9_-]/gi, "_");

  const link = document.createElement("a");

  link.download = `JIBWIS-ID-Form-${safeId}.png`;

  link.href = canvas.toDataURL("image/png");

  link.click();

}
// ======================================
// END OF FAG ID FORM MANAGER
// ======================================
