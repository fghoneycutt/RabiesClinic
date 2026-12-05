
import { useEffect } from 'react';

export default function DocumentTitle() {
  useEffect(() => {
    const suffix = ' | ShelterHelper';

    const updateTitle = () => {
      const currentTitle = document.title;

      const baseTitle = currentTitle.replace(
        /\s*\|\s*ShelterHelper$/,
        ''
      );

      if (!baseTitle) return;

      const newTitle = `${baseTitle}${suffix}`;

      // Important: Only update when the title actually needs changing.
      // This prevents the MutationObserver from triggering itself forever.
      if (currentTitle !== newTitle) {
        document.title = newTitle;
      }
    };

    updateTitle();

    const titleElement = document.querySelector('title');

    if (!titleElement) return;

    const observer = new MutationObserver(updateTitle);

    observer.observe(titleElement, {
      childList: true,
      characterData: true,
      subtree: true,
    });

    return () => observer.disconnect();
  }, []);

  return null;
}
