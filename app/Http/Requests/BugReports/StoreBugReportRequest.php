<?php

namespace App\Http\Requests\BugReports;

use App\Models\Application;
use App\Models\BugReport;
use App\Models\TestSession;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreBugReportRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $nullIfBlank = fn (mixed $value): mixed => is_string($value)
            ? (trim($value) === '' ? null : trim($value))
            : $value;

        $steps = $this->input('steps', []);
        if (is_array($steps)) {
            $cleaned = [];
            foreach ($steps as $step) {
                if (is_array($step)) {
                    $instruction = trim((string) ($step['instruction'] ?? ''));
                    if ($instruction !== '') {
                        $cleaned[] = ['instruction' => $instruction];
                    }
                } elseif (is_string($step)) {
                    $instruction = trim($step);
                    if ($instruction !== '') {
                        $cleaned[] = ['instruction' => $instruction];
                    }
                }
            }
            $steps = $cleaned;
        }

        $reporterInitial = is_string($this->reporter_initial)
            ? strtoupper((string) preg_replace('/[^A-Za-z0-9]/', '', trim($this->reporter_initial)))
            : $this->reporter_initial;

        $this->merge([
            'application_id' => $this->filled('application_id') ? $this->input('application_id') : null,
            'reporter_initial' => $reporterInitial === '' ? null : $reporterInitial,
            'title' => is_string($this->title) ? trim($this->title) : $this->title,
            'description' => is_string($this->description) ? trim($this->description) : $this->description,
            'preconditions' => $nullIfBlank($this->preconditions),
            'expected_result' => is_string($this->expected_result) ? trim($this->expected_result) : $this->expected_result,
            'actual_result' => is_string($this->actual_result) ? trim($this->actual_result) : $this->actual_result,
            'suspected_area' => $nullIfBlank($this->suspected_area),
            'suspected_cause' => $nullIfBlank($this->suspected_cause),
            'is_context_overridden' => filter_var($this->input('is_context_overridden', false), FILTER_VALIDATE_BOOLEAN),
            'platform' => $nullIfBlank($this->platform),
            'environment' => $nullIfBlank($this->environment),
            'app_version' => $nullIfBlank($this->app_version),
            'build_number' => $nullIfBlank($this->build_number),
            'release_version' => $nullIfBlank($this->release_version),
            'build_version' => $nullIfBlank($this->build_version),
            'device_name' => $nullIfBlank($this->device_name),
            'os_name' => $nullIfBlank($this->os_name),
            'os_version' => $nullIfBlank($this->os_version),
            'browser_name' => $nullIfBlank($this->browser_name),
            'browser_version' => $nullIfBlank($this->browser_version),
            'steps' => $steps,
        ]);
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        $isOverridden = $this->boolean('is_context_overridden');

        return [
            'module_id' => [
                'required',
                'integer',
                Rule::exists('modules', 'id')->whereNull('deleted_at'),
            ],
            'application_id' => [
                'nullable',
                'integer',
                Rule::exists('applications', 'id')->whereNull('deleted_at'),
            ],
            'test_session_id' => [
                'required',
                'integer',
                Rule::exists('test_sessions', 'id')->whereNull('deleted_at'),
            ],
            'discovered_date' => ['required', 'date'],

            'is_context_overridden' => ['boolean'],
            'platform' => $isOverridden
                ? ['required', 'string', Rule::in(BugReport::PLATFORMS)]
                : ['nullable', 'string', Rule::in(BugReport::PLATFORMS)],
            'environment' => $isOverridden
                ? ['required', 'string', Rule::in(BugReport::ENVIRONMENTS)]
                : ['nullable', 'string', Rule::in(BugReport::ENVIRONMENTS)],
            'app_version' => ['nullable', 'string', 'max:60'],
            'build_number' => ['nullable', 'string', 'max:60'],
            'release_version' => ['nullable', 'string', 'max:60'],
            'build_version' => ['nullable', 'string', 'max:60'],

            'title' => ['required', 'string', 'max:200'],
            'description' => ['required', 'string', 'max:10000'],
            'preconditions' => ['nullable', 'string', 'max:5000'],
            'expected_result' => ['required', 'string', 'max:5000'],
            'actual_result' => ['required', 'string', 'max:5000'],

            'steps' => ['array'],
            'steps.*.instruction' => ['required', 'string', 'max:2000'],

            'reporter_initial' => ['nullable', 'string', 'max:4', 'regex:/^[A-Za-z0-9]+$/'],

            'suspected_area' => ['required', 'string', Rule::in(BugReport::SUSPECTED_AREAS)],
            'suspected_cause' => ['nullable', 'string', 'max:5000'],

            'severity' => ['required', 'string', Rule::in(BugReport::SEVERITIES)],
            'priority' => ['required', 'string', Rule::in(BugReport::PRIORITIES)],
            'status' => ['required', 'string', Rule::in(BugReport::STATUSES)],

            'device_name' => ['nullable', 'string', 'max:120'],
            'os_name' => ['nullable', 'string', 'max:80'],
            'os_version' => ['nullable', 'string', 'max:60'],
            'browser_name' => ['nullable', 'string', 'max:80'],
            'browser_version' => ['nullable', 'string', 'max:60'],
        ];
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            if (
                $validator->errors()->has('module_id')
                || $validator->errors()->has('application_id')
                || $validator->errors()->has('test_session_id')
            ) {
                return;
            }

            $session = TestSession::find($this->integer('test_session_id'));
            if (! $session) {
                return;
            }

            if ($session->module_id !== $this->integer('module_id')) {
                $validator->errors()->add(
                    'test_session_id',
                    'Test session yang dipilih harus berasal dari modul yang sama.'
                );
                return;
            }

            if ($session->application_id !== null) {
                if (! $this->filled('application_id')) {
                    $validator->errors()->add(
                        'application_id',
                        'Aplikasi wajib dipilih untuk test session Android / iOS.'
                    );
                    return;
                }

                $application = Application::find($this->integer('application_id'));
                if ($application && $application->module_id !== $this->integer('module_id')) {
                    $validator->errors()->add(
                        'application_id',
                        'Aplikasi yang dipilih harus berasal dari modul yang sama.'
                    );
                }

                if ($application && $session->application_id !== $application->id) {
                    $validator->errors()->add(
                        'test_session_id',
                        'Test session yang dipilih harus berasal dari aplikasi yang sama.'
                    );
                }
            }
        });
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'module_id.required' => 'Modul wajib dipilih.',
            'module_id.exists' => 'Modul yang dipilih tidak valid.',
            'application_id.required' => 'Aplikasi wajib dipilih.',
            'application_id.exists' => 'Aplikasi yang dipilih tidak valid.',
            'test_session_id.required' => 'Test session wajib dipilih.',
            'test_session_id.exists' => 'Test session yang dipilih tidak valid.',
            'discovered_date.required' => 'Tanggal ditemukan wajib diisi.',
            'discovered_date.date' => 'Format tanggal tidak valid.',
            'platform.required' => 'Platform wajib dipilih saat override konteks diaktifkan.',
            'platform.in' => 'Platform tidak valid.',
            'environment.required' => 'Environment wajib dipilih saat override konteks diaktifkan.',
            'environment.in' => 'Environment tidak valid.',
            'title.required' => 'Judul bug wajib diisi.',
            'title.max' => 'Judul bug maksimal 200 karakter.',
            'description.required' => 'Deskripsi bug wajib diisi.',
            'expected_result.required' => 'Expected result wajib diisi.',
            'actual_result.required' => 'Actual result wajib diisi.',
            'severity.required' => 'Severity wajib dipilih.',
            'severity.in' => 'Severity tidak valid.',
            'priority.required' => 'Priority wajib dipilih.',
            'priority.in' => 'Priority tidak valid.',
            'status.required' => 'Status wajib dipilih.',
            'status.in' => 'Status tidak valid.',
            'reporter_initial.max' => 'Inisial maksimal 4 karakter.',
            'reporter_initial.regex' => 'Inisial hanya boleh berisi huruf atau angka.',
            'suspected_area.required' => 'Suspected area wajib dipilih untuk membentuk kode bug.',
            'suspected_area.in' => 'Area dugaan tidak valid.',
        ];
    }
}
