export default function LoadingSpinner() {
  return (
    <div className="flex justify-center items-center h-64">
      <div
        role="status"
        aria-label="Loading"
        className="h-8 w-8 animate-spin rounded-full border-2 border-gray-200 border-t-gray-900"
      />
    </div>
  );
}