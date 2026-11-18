/** Leaves this page for another address (used after approving an AI application). Replaceable in tests. */
export const navigation = {
  goTo: (url: string): void => {
    window.location.assign(url);
  },
};
