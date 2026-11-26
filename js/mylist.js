/* ============================================
   StreamVerse — mylist.js
   LocalStorage-backed "My List"
   ============================================ */

const STORAGE_KEY = "streamverse_mylist";

function getMyList() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch (e) {
    return [];
  }
}

function saveMyList(list) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
}

function isInMyList(id) {
  return getMyList().includes(Number(id));
}

function addToMyList(id) {
  id = Number(id);
  const list = getMyList();
  if (!list.includes(id)) {
    list.push(id);
    saveMyList(list);
    showToast("Added to My List");
  }
}

function removeFromMyList(id) {
  id = Number(id);
  const list = getMyList().filter(x => x !== id);
  saveMyList(list);
  showToast("Removed from My List");
}

function showToast(message) {
  let toast = document.getElementById("toastFeedback");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "toastFeedback";
    toast.className = "toast-feedback";
    document.body.appendChild(toast);
  }
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2200);
}

/* ---------- MY LIST PAGE ---------- */

function renderMyList() {
  const container = document.getElementById("myListGrid");
  if (!container) return;

  const ids = getMyList();
  const saved = [];

  for (let i = 0; i < catalogue.length; i++) {
    if (ids.includes(catalogue[i].id)) {
      saved.push(catalogue[i]);
    }
  }

  if (saved.length === 0) {
    container.innerHTML = `
      <div class="col-12">
        <div class="empty-state-card">
          <h3>Your list is empty</h3>
          <p>Browse the catalogue and add titles you want to watch later.</p>
          <a href="browse.html" class="btn-glow">Explore Catalogue</a>
        </div>
      </div>`;
    return;
  }

  let html = "";
  for (let i = 0; i < saved.length; i++) {
    html += buildMovieCard(saved[i]);
  }
  container.innerHTML = html;
}

document.addEventListener("DOMContentLoaded", function () {
  renderMyList();
});

// Handle the Remove button click directly on the card
document.addEventListener("click", function(e) {
  const removeBtn = e.target.closest(".remove-btn");
  
  if (removeBtn) {
    e.preventDefault(); 
    e.stopPropagation(); // This stops the modal from opening!
    
    const movieId = removeBtn.dataset.id;
    removeFromMyList(movieId); 
    
    const cardCol = removeBtn.closest(".col-6");
    if (cardCol) {
      cardCol.style.opacity = "0";
      setTimeout(() => {
        cardCol.remove();
        if (document.getElementById("myListGrid").children.length === 0) {
          renderMyList();
        }
      }, 300); 
    }
  }
});