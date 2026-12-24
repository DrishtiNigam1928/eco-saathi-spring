import DeptAdminLayout from "../components/DeptAdminLayout";

export default function DeptSettings() {
  return (
    <DeptAdminLayout>
      <div className="space-y-6">
        <div className="pb-4 border-b border-gray-200">
          <h1 className="text-3xl font-bold text-gray-900">Settings</h1>
        </div>
        <div className="sa-card p-6 border border-gray-200">
          <p className="text-sm text-[var(--soft-text)]">
            Department settings and preferences.
          </p>
        </div>
      </div>
    </DeptAdminLayout>
  );
}
