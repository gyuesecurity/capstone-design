(() => {
  const button = document.querySelector("[data-page5-show-password]");
  const field = document.getElementById("password");
  button.addEventListener("click", () => {
    const show = field.type === "password";
    field.type = show ? "text" : "password";
    button.setAttribute("aria-pressed", String(show));
    button.setAttribute("aria-label", show ? "비밀번호 숨기기" : "비밀번호 표시");
  });
})();
