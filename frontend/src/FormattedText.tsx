// Shows text with **bold** parts in bold. Everything else stays plain text.
export default function FormattedText({ text }: { text: string }) {
  // Splitting on a pattern with brackets keeps the bold parts at odd positions.
  const parts = text.split(/\*\*(.+?)\*\*/g);

  return (
    <>
      {parts.map((part, index) =>
        index % 2 === 1 ? <strong key={index}>{part}</strong> : part,
      )}
    </>
  );
}