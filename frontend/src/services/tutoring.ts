export const tutoringAPI = {
  ask: (question: string) =>
    fetch('/api/tutoring/ask', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${localStorage.getItem('token')}`,
      },
      body: JSON.stringify({ question }),
    }),
};
