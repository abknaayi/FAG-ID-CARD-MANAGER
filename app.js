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


// ======================================
// 15. EXPORT ID FORM
// ======================================

async function exportForm(member) {

  const template = new Image();

  template.src = "assets/id-form-template.png";

  await new Promise((resolve, reject) => {

    template.onload = resolve;

    template.onerror = () => reject(
      new Error("ID form template image not found.")
    );

  });

  const canvas = document.createElement("canvas");

  canvas.width = template.naturalWidth;

  canvas.height = template.naturalHeight;

  const ctx = canvas.getContext("2d");

  if (!ctx) {

    throw new Error("Could not create export canvas.");

  }

  ctx.drawImage(template, 0, 0);

  // Coordinates use a 1186 x 1536 reference canvas.
  // They are scaled to the actual uploaded image size.

  const sx = canvas.width / 1186;
  const sy = canvas.height / 1536;

  function write(text, x, y, size = 25) {

    ctx.font = `${size * sy}px Georgia, serif`;

    ctx.fillStyle = "#111";

    ctx.textAlign = "left";

    ctx.textBaseline = "middle";

    ctx.fillText(
      String(text || ""),
      x * sx,
      y * sy
    );

  }

  // Form number
  write(member.formNo, 515, 275, 24);

  // ID card number
  write(member.idCardNo, 550, 373, 24);

  // Member information
  write(member.fullName, 340, 496);

  write(member.rank, 260, 563);

  write(member.detachment, 380, 631);

  write(member.division, 285, 699);

  write(member.state, 260, 766);

  write(member.nationality, 365, 833);


  // PHONE NUMBER: 11 boxes

  const phone = String(member.phone || "")
    .replace(/\D/g, "")
    .slice(0, 11);

  ctx.font = `${25 * sy}px Georgia, serif`;

  ctx.textAlign = "center";

  phone.split("").forEach((digit, index) => {

    ctx.fillText(
      digit,
      (335 + index * 39) * sx,
      884 * sy
    );

  });


  // Occupation
  write(member.occupation, 355, 970);


  // DATE OF BIRTH: DDMMYYYY

  const parts = String(member.dob || "").split("-");

  const dob = parts.length === 3
    ? parts[2] + parts[1] + parts[0]
    : "";

  ctx.textAlign = "center";

  ctx.font = `${25 * sy}px Georgia, serif`;

  dob.split("").forEach((digit, index) => {

    ctx.fillText(
      digit,
      (444 + index * 40) * sx,
      1022 * sy
    );

  });


  // Blood group
  write(member.bloodGroup, 405, 1100, 26);


  // NIN: 11 boxes

  const nin = String(member.nin || "")
    .replace(/\D/g, "")
    .slice(0, 11);

  ctx.font = `${24 * sy}px Georgia, serif`;

  ctx.textAlign = "center";

  nin.split("").forEach((digit, index) => {

    ctx.fillText(
      digit,
      (397 + index * 38) * sx,
      1168 * sy
    );

  });


  // Voters card number
  write(member.votersCard || "—", 510, 1238, 22);


  // Download PNG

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
