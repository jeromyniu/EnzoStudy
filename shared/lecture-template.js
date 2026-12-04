// Call with trusted markup from a lesson template.
function lectureTemplate(title, {content, actions}) {
  return `
<section class="lecture-page card" aria-label="${title}">
  <div class="lecture-content">${content}</div>
  <div class="actions">${actions}</div>
</section>
`;
}
