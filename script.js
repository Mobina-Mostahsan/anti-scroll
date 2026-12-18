const STORAGE_KEY = "anti-scroll-activities";
const WHEEL_SEGMENT_COUNT = 6;
const WHEEL_START_ANGLE = 0;
const WHEEL_SPIN_DURATION = 2800;

const segmentColors = [
  "#4b3f72",
  "#333c5e",
  "#274c52",
  "#56384b",
  "#574630",
  "#2b445e",
];
const defaultActivities = [
  { id: "read", title: "Read 10 pages", category: "Reading", color: segmentColors[0] },
  { id: "english", title: "Practice English", category: "Language", color: segmentColors[1] },
  { id: "python", title: "Learn Python", category: "Coding", color: segmentColors[2] },
  { id: "figma", title: "Practice Figma", category: "Design", color: segmentColors[3] },
  { id: "walk", title: "Take a short walk", category: "Movement", color: segmentColors[4] },
  { id: "podcast", title: "Listen to a podcast", category: "Audio", color: segmentColors[5] },
];

const wheel = document.querySelector("#wheel");
const wheelLabels = document.querySelector("#wheelLabels");
const spinButton = document.querySelector("#spinButton");
const heroTitle = document.querySelector("#heroTitle");
const heroSubtitle = document.querySelector("#heroSubtitle");
const activityList = document.querySelector("#activityList");
const openModalButton = document.querySelector("#openModalButton");
const closeModalButton = document.querySelector("#closeModalButton");
const cancelModalButton = document.querySelector("#cancelModalButton");
const modal = document.querySelector("#activityModal");
const activityForm = document.querySelector("#activityForm");
const activityTitleInput = document.querySelector("#activityTitle");
const activityCategoryInput = document.querySelector("#activityCategory");
const contentScreen = document.querySelector(".content");
const resultScreen = document.querySelector("#resultScreen");
const resultTitle = document.querySelector("#resultTitle");
const resultCategory = document.querySelector("#resultCategory");
const resultMessage = document.querySelector("#resultMessage");
const letsDoItButton = document.querySelector("#letsDoItButton");
const backToWheelButton = document.querySelector("#backToWheelButton");
const spinAgainButton = document.querySelector("#spinAgainButton");
const completionMessage = document.querySelector("#completionMessage");
const completedList = document.querySelector("#completedList");
const completedCount = document.querySelector("#completedCount");
const storageError = document.querySelector("#storageError");

let storageReady = true;
let completedHistory = [];
let activities = loadActivities();
let currentRotation = 0;
let isSpinning = false;
let editingActivityId = null;
let selectedActivityId = null;

function loadActivities() {
  let serialized;
  try {
    serialized = window.localStorage.getItem(STORAGE_KEY);
  } catch (error) {
    return handleStorageReadFailure(error);
  }

  if (serialized === null) return createDefaultActivities();

  let saved;
  try {
    saved = JSON.parse(serialized);
  } catch (error) {
    return handleStorageReadFailure(error);
  }

  if (Array.isArray(saved)) {
    const restored = normalizeActivityList(saved);
    if (!restored) return handleStorageReadFailure(new Error("Invalid saved activity list."));

    completedHistory = restored
      .filter((activity) => activity.completed)
      .map((activity) => ({ ...activity, completed: true }));
    const activeActivities = restored.filter((activity) => !activity.completed);
    assignActivityColors(activeActivities);
    return activeActivities;
  }

  if (
    saved &&
    typeof saved === "object" &&
    !Array.isArray(saved) &&
    (Array.isArray(saved.activities) || Array.isArray(saved.completedHistory)) &&
    (saved.activities === undefined || Array.isArray(saved.activities)) &&
    (saved.completedHistory === undefined || Array.isArray(saved.completedHistory))
  ) {
    const restoredActivities = normalizeActivityList(saved.activities || []);
    const restoredHistory = normalizeActivityList(saved.completedHistory || []);
    if (!restoredActivities || !restoredHistory) {
      return handleStorageReadFailure(new Error("Invalid saved activity data."));
    }

    completedHistory = restoredHistory.map((activity) => ({
      ...activity,
      completed: true,
    }));

    const previouslyCompleted = restoredActivities.filter(
      (activity) => activity.completed
    );
    const completedById = new Map(
      [...previouslyCompleted, ...completedHistory].map((activity) => [
        activity.id,
        activity,
      ])
    );
    completedHistory = [...completedById.values()];
    const activeActivities = restoredActivities.filter(
      (activity) => !activity.completed
    );
    assignActivityColors(activeActivities);
    return activeActivities;
  }

  return handleStorageReadFailure(new Error("Unsupported saved activity data."));
}

function createDefaultActivities() {
  const initialActivities = defaultActivities.map((activity) => ({
    ...activity,
    completed: false,
  }));
  assignActivityColors(initialActivities);
  return initialActivities;
}

function normalizeActivityList(items) {
  const restored = items.map(normalizeActivity);
  return restored.some((activity) => !activity) ? null : restored;
}

function handleStorageReadFailure(error) {
  console.warn("Could not load saved activities. Existing data was left untouched.", error);
  storageReady = false;
  showStorageError(
    "Saved activities could not be read. Existing data was left untouched. Restore browser storage access and reload to try again."
  );

  return createDefaultActivities();
}

function showStorageError(message) {
  storageError.textContent = message;
  storageError.hidden = false;
  if (!modal.hidden) {
    document.querySelector("#modalError").textContent = message;
  }
}

function clearStorageError() {
  storageError.textContent = "";
  storageError.hidden = true;
}

function normalizeActivity(activity) {
  if (!activity || typeof activity !== "object" || !activity.id) return null;

  return {
    ...activity,
    completed: activity.completed === true,
    completedAt: typeof activity.completedAt === "string" ? activity.completedAt : null,
  };
}

function assignActivityColors(activityList) {
  activityList.forEach((activity, index) => {
    activity.color = segmentColors[index % segmentColors.length];
  });
}

function saveActivities(nextActivities, nextHistory) {
  if (!storageReady) {
    showStorageError("Saved activities are unavailable. Your changes were not saved.");
    return false;
  }

  try {
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        activities: nextActivities,
        completedHistory: nextHistory,
      })
    );
    clearStorageError();
    return true;
  } catch (error) {
    console.warn("Could not save activities.", error);
    showStorageError(
      "Could not save your changes. Nothing was changed. Check browser storage and try again."
    );
    return false;
  }
}

function createIcon(type) {
  if (type === "delete") {
    return `
      <svg viewBox="0 0 18 18" aria-hidden="true">
        <path d="M5 5V15H13V5M4 3H14M7 3V2H11V3M7 7V12M11 7V12"
          fill="none" stroke="currentColor" stroke-width="1.35"
          stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    `;
  }

  if (type === "edit") {
    return `
      <svg viewBox="0 0 18 18" aria-hidden="true">
        <path d="M3 14.5L4 11L11.5 3.5C12.3 2.7 13.6 2.7 14.4 3.5C15.2 4.3 15.2 5.6 14.4 6.4L7 13.5L3 14.5ZM10.5 4.5L13.5 7.5"
          fill="none" stroke="currentColor" stroke-width="1.35"
          stroke-linecap="round" stroke-linejoin="round"/>
      </svg>
    `;
  }

  return "";
}

function setActivityMutationControlsDisabled(disabled) {
  openModalButton.disabled = disabled;
  activityList.querySelectorAll(".activity-action").forEach((button) => {
    button.disabled = disabled;
  });
}

function renderActivities() {
  activityList.replaceChildren();

  if (activities.length === 0) {
    const emptyState = document.createElement("div");
    emptyState.className = "empty-state";
    emptyState.textContent = "Add an activity to start";
    activityList.append(emptyState);
  } else {
    activities.forEach((activity, index) => {
      const card = document.createElement("article");
      card.className = "activity-card";
      if (activity.completed) {
        card.classList.add("is-completed");
        card.setAttribute("aria-label", `${activity.title}, completed`);
      } else {
        card.setAttribute("aria-label", activity.title);
      }

      const info = document.createElement("div");
      info.className = "activity-info";

      const dot = document.createElement("span");
      dot.className = "activity-dot";
      dot.style.backgroundColor = activity.color;

      const copy = document.createElement("div");
      copy.className = "activity-copy";

      const title = document.createElement("h3");
      title.textContent = activity.title;

      const category = document.createElement("p");
      category.className = "activity-category";
      category.textContent = activity.category;

      const metadata = document.createElement("div");
      metadata.className = "activity-meta";
      const queueStatus = document.createElement("span");
      queueStatus.className = "activity-queue-status";
      queueStatus.textContent = index < WHEEL_SEGMENT_COUNT ? "On wheel" : "Queued";
      metadata.append(category, queueStatus);

      copy.append(title, metadata);
      info.append(dot, copy);

      const actions = document.createElement("div");
      actions.className = "activity-actions";

      const editButton = document.createElement("button");
      editButton.className = "activity-action";
      editButton.type = "button";
      editButton.setAttribute("aria-label", `Edit ${activity.title}`);
      editButton.innerHTML = createIcon("edit");
      editButton.addEventListener("click", () => openEditModal(activity.id));

      const deleteButton = document.createElement("button");
      deleteButton.className = "activity-action";
      deleteButton.type = "button";
      deleteButton.setAttribute("aria-label", `Delete ${activity.title}`);
      deleteButton.innerHTML = createIcon("delete");
      deleteButton.addEventListener("click", () => deleteActivity(activity.id));

      actions.append(editButton, deleteButton);
      card.append(info, actions);
      activityList.append(card);
    });
  }

  renderCompletedHistory();
  setActivityMutationControlsDisabled(isSpinning);
  spinButton.disabled = isSpinning || getWheelSegments().length === 0;
}

function renderCompletedHistory() {
  completedList.replaceChildren();
  completedCount.textContent = String(completedHistory.length);

  if (completedHistory.length === 0) {
    const emptyState = document.createElement("div");
    emptyState.className = "empty-state";
    emptyState.textContent = "Completed activities will appear here";
    completedList.append(emptyState);
    return;
  }

  [...completedHistory].reverse().forEach((activity) => {
    const card = document.createElement("article");
    card.className = "activity-card is-completed history-card";

    const info = document.createElement("div");
    info.className = "activity-info";

    const dot = document.createElement("span");
    dot.className = "activity-dot";
    dot.style.backgroundColor = activity.color || segmentColors[0];

    const copy = document.createElement("div");
    copy.className = "activity-copy";

    const title = document.createElement("h3");
    title.textContent = activity.title;

    const metadata = document.createElement("div");
    metadata.className = "activity-meta";
    const category = document.createElement("p");
    category.className = "activity-category";
    category.textContent = activity.category;

    const completedDate = document.createElement("span");
    completedDate.className = "completed-date";
    const completedTimestamp = activity.completedAt
      ? Date.parse(activity.completedAt)
      : Number.NaN;
    completedDate.textContent = Number.isNaN(completedTimestamp)
      ? "Completed"
      : new Date(completedTimestamp).toLocaleDateString();

    metadata.append(category, completedDate);
    copy.append(title, metadata);
    info.append(dot, copy);
    card.append(info);
    completedList.append(card);
  });
}

function getWheelSegments() {
  return activities.slice(0, WHEEL_SEGMENT_COUNT);
}

function renderWheel() {
  wheelLabels.replaceChildren();

  const segments = getWheelSegments();
  if (segments.length === 0) {
    wheel.style.background = "#20232b";
    return;
  }

  const sizePerSegment = 360 / segments.length;
  const stops = segments
    .map((activity, index) => {
    const color = activity.color;
    const start = index * sizePerSegment;
    const end = (index + 1) * sizePerSegment;
    return `${color} ${start}deg ${end}deg`;
    })
    .join(", ");

  wheel.style.background = `conic-gradient(from ${WHEEL_START_ANGLE}deg, ${stops})`;

  segments.forEach((activity, index) => {
    if (!activity) return;

    const label = document.createElement("div");
    label.className = "wheel-label";
    const angle = WHEEL_START_ANGLE + index * sizePerSegment + sizePerSegment / 2;
    label.style.setProperty("--angle", `${angle}deg`);

    const title = document.createElement("strong");
    title.textContent = activity.title;

    label.dataset.segmentIndex = String(index);
    label.append(title);
    wheelLabels.append(label);
  });
}

function deleteActivity(id) {
  if (isSpinning || !storageReady) return;

  const nextActivities = activities
    .filter((activity) => activity.id !== id)
    .map((activity) => ({ ...activity }));
  assignActivityColors(nextActivities);
  if (!saveActivities(nextActivities, completedHistory)) return;

  activities = nextActivities;
  render();
}

function openModal() {
  if (isSpinning || !storageReady) return;

  editingActivityId = null;
  document.querySelector("#modalTitle").textContent = "Add activity";
  document.querySelector(".primary-button").textContent = "Add activity";
  activityForm.reset();
  document.querySelector("#modalError").textContent = "";
  modal.hidden = false;
  document.body.style.overflow = "hidden";
  activityTitleInput.focus();
}

function openEditModal(id) {
  if (isSpinning || !storageReady) return;

  const activity = activities.find((item) => item.id === id);
  if (!activity) return;

  editingActivityId = id;
  document.querySelector("#modalTitle").textContent = "Edit activity";
  document.querySelector(".primary-button").textContent = "Save changes";
  activityTitleInput.value = activity.title;
  activityCategoryInput.value = activity.category;
  document.querySelector("#modalError").textContent = "";
  modal.hidden = false;
  document.body.style.overflow = "hidden";
  activityTitleInput.focus();
  activityTitleInput.select();
}

function closeModal() {
  modal.hidden = true;
  document.body.style.overflow = "";
  editingActivityId = null;
  activityForm.reset();
  document.querySelector("#modalError").textContent = "";
  openModalButton.focus();
}

function addActivity(event) {
  event.preventDefault();
  if (isSpinning || !storageReady) return;

  const title = activityTitleInput.value.trim();
  const category = activityCategoryInput.value.trim();
  const errorElement = document.querySelector("#modalError");
  errorElement.textContent = "";

  if (!title) {
    errorElement.textContent = "Please enter an activity name.";
    activityTitleInput.focus();
    return;
  }

  if (!category) {
    errorElement.textContent = "Please enter a category.";
    activityCategoryInput.focus();
    return;
  }

  const nextActivities = activities.map((activity) => ({ ...activity }));

  if (editingActivityId) {
    const activityIndex = nextActivities.findIndex(
      (activity) => activity.id === editingActivityId
    );

    if (activityIndex !== -1) {
      nextActivities[activityIndex] = {
        ...nextActivities[activityIndex],
        title,
        category,
      };
    }
  } else {
    nextActivities.push({
      id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      title,
      category,
      color: segmentColors[nextActivities.length % segmentColors.length],
      completed: false,
    });
    assignActivityColors(nextActivities);
  }

  if (!saveActivities(nextActivities, completedHistory)) return;

  activities = nextActivities;
  render();
  closeModal();
}

function spinWheel() {
  const activeSegments = getWheelSegments();
  if (isSpinning || !storageReady || activeSegments.length === 0 || !modal.hidden) return;

  isSpinning = true;
  setActivityMutationControlsDisabled(true);
  spinButton.disabled = true;
  const segmentSize = 360 / activeSegments.length;
  const targetIndex = Math.floor(Math.random() * activeSegments.length);
  const targetCenter = WHEEL_START_ANGLE + targetIndex * segmentSize + segmentSize / 2;
  const targetRotation = normalizeAngle(-targetCenter);
  const currentNormalized = normalizeAngle(currentRotation);
  const alignmentRotation = normalizeAngle(targetRotation - currentNormalized);
  currentRotation += 360 * 5 + alignmentRotation;
  wheel.style.setProperty("--wheel-rotation", `${currentRotation}deg`);
  wheel.style.transform = `rotate(${currentRotation}deg)`;

  heroTitle.textContent = "Spinning the wheel...";
  heroSubtitle.textContent = "Choosing your next move.";

  let fallbackTimer;
  let finished = false;

  const finishSpin = () => {
    if (finished) return;
    finished = true;
    window.clearTimeout(fallbackTimer);
    wheel.removeEventListener("transitionend", onTransitionEnd);

    const finalRotation = getFinalWheelRotation();
    const activeSegments = getWheelSegments();
    if (activeSegments.length === 0) {
      isSpinning = false;
      heroTitle.textContent = "No activities yet";
      heroSubtitle.textContent = "Add an activity to spin the wheel.";
      renderActivities();
      return;
    }

    const pointerAngleOnWheel = normalizeAngle(-finalRotation);
    const segmentOffset = normalizeAngle(pointerAngleOnWheel - WHEEL_START_ANGLE);
    const segmentIndex = Math.floor(segmentOffset / (360 / activeSegments.length));
    const selectedActivity = activeSegments[segmentIndex];

    if (selectedActivity) {
      showResultScreen(selectedActivity);
    }

    isSpinning = false;
    renderActivities();
  };

  const onTransitionEnd = (event) => {
    if (event.target === wheel && event.propertyName === "transform") {
      finishSpin();
    }
  };

  wheel.addEventListener("transitionend", onTransitionEnd);
  fallbackTimer = window.setTimeout(finishSpin, WHEEL_SPIN_DURATION + 500);
}

function getActivityEncouragement(activity) {
  if (activity.title === "Read 10 pages") {
    return "Ten quiet pages beat ten minutes of endless feeds. Put your phone face down and start.";
  }

  return "One intentional activity beats another endless scroll. Put your phone aside and start.";
}

function showResultScreen(activity) {
  selectedActivityId = activity.id;
  completionMessage.hidden = true;
  letsDoItButton.disabled = activity.completed === true;
  letsDoItButton.textContent = activity.completed ? "COMPLETED" : "MARK AS COMPLETED";
  resultTitle.textContent = activity.title;
  resultCategory.textContent = activity.category;
  resultMessage.textContent = getActivityEncouragement(activity);
  contentScreen.hidden = true;
  resultScreen.hidden = false;
  resultTitle.focus({ preventScroll: true });
}

function returnToHome() {
  resultScreen.hidden = true;
  contentScreen.hidden = false;
  heroTitle.textContent = "Feeling the urge to scroll?";
  heroSubtitle.innerHTML = "Make a better choice. Let the<br />wheel decide.";
  spinButton.focus({ preventScroll: true });
}

function completeSelectedActivity() {
  if (isSpinning || !storageReady || !selectedActivityId) return;

  const activity = activities.find((item) => item.id === selectedActivityId);
  if (!activity) return;

  const completedActivity = {
    ...activity,
    completed: true,
    completedAt: new Date().toISOString(),
  };
  const nextActivities = activities
    .filter((item) => item.id !== selectedActivityId)
    .map((item) => ({ ...item }));
  const nextHistory = [...completedHistory, completedActivity];
  assignActivityColors(nextActivities);
  if (!saveActivities(nextActivities, nextHistory)) return;

  activities = nextActivities;
  completedHistory = nextHistory;
  render();
  selectedActivityId = null;
  returnToHome();
  heroTitle.textContent = "Activity completed";
  heroSubtitle.textContent = `${completedActivity.title} saved to completed history.`;
}

function normalizeAngle(angle) {
  return ((angle % 360) + 360) % 360;
}

function getFinalWheelRotation() {
  const transform = window.getComputedStyle(wheel).transform;
  if (transform === "none") return 0;

  if (typeof DOMMatrixReadOnly !== "undefined") {
    const matrix = new DOMMatrixReadOnly(transform);
    return normalizeAngle((Math.atan2(matrix.b, matrix.a) * 180) / Math.PI);
  }

  const values = transform.match(/matrix\(([^)]+)\)/);
  if (!values) return normalizeAngle(currentRotation);

  const [a, b] = values[1].split(",").map(Number);
  return normalizeAngle((Math.atan2(b, a) * 180) / Math.PI);
}

function render() {
  if (!storageReady) {
    activityList.replaceChildren();
    completedList.replaceChildren();
    completedCount.textContent = "-";
    wheelLabels.replaceChildren();
    wheel.style.background = "#20232b";
    spinButton.disabled = true;
    setActivityMutationControlsDisabled(true);
    return;
  }

  renderActivities();
  renderWheel();
}

openModalButton.addEventListener("click", openModal);
closeModalButton.addEventListener("click", closeModal);
cancelModalButton.addEventListener("click", closeModal);
spinButton.addEventListener("click", spinWheel);
letsDoItButton.addEventListener("click", completeSelectedActivity);
backToWheelButton.addEventListener("click", returnToHome);
spinAgainButton.addEventListener("click", returnToHome);
activityForm.addEventListener("submit", addActivity);

modal.addEventListener("click", (event) => {
  if (event.target === modal) closeModal();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !modal.hidden) closeModal();
});

render();
