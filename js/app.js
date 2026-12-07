// Entry point for the app's JavaScript.
document.addEventListener("DOMContentLoaded", () => {
  const message = document.getElementById("message");
  const button = document.getElementById("action-button");
  let clicks = 0;

  button.addEventListener("click", () => {
    clicks += 1;
    message.textContent = `You clicked the button ${clicks} time${clicks === 1 ? "" : "s"}.`;
  });
});
