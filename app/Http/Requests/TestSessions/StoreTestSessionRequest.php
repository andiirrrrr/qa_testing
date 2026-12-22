<?php

namespace App\Http\Requests\TestSessions;

use App\Models\Application;
use App\Models\TestSession;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class StoreTestSessionRequest extends FormRequest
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

        $normalizeTime = function (mixed $value): mixed {
            if (! is_string($value)) {
                return $value;
            }
            $trimmed = trim($value);
            if ($trimmed === '') {
                return null;
            }
            return strlen($trimmed) >= 5 ? substr($trimmed, 0, 5) : $trimmed;
        };

        $this->merge([
            'application_id' => $this->input('platform') === 'website'
                ? null
                : ($this->filled('application_id') ? $this->input('application_id') : null),
            'name' => is_string($this->name) ? trim($this->name) : $this->name,
            'app_version' => $nullIfBlank($this->app_version),
            'build_number' => $nullIfBlank($this->build_number),
            'release_version' => $nullIfBlank($this->release_version),
            'build_version' => $nullIfBlank($this->build_version),
            'start_time' => $normalizeTime($this->start_time),
            'end_time' => $normalizeTime($this->end_time),
            'notes' => $nullIfBlank($this->notes),
        ]);
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        $rules = [
            'module_id' => [
                'required',
                'integer',
                Rule::exists('modules', 'id')->whereNull('deleted_at'),
            ],
            'application_id' => [
                Rule::requiredIf(fn () => in_array($this->input('platform'), ['android', 'ios'], true)),
                'nullable',
                'integer',
                Rule::exists('applications', 'id')->whereNull('deleted_at'),
            ],
            'name' => ['required', 'string', 'max:180'],
            'testing_date' => ['required', 'date'],
            'platform' => ['required', 'string', Rule::in(TestSession::PLATFORMS)],
            'environment' => ['required', 'string', Rule::in(TestSession::ENVIRONMENTS)],
            'app_version' => ['nullable', 'string', 'max:60'],
            'build_number' => ['nullable', 'string', 'max:60'],
            'release_version' => ['nullable', 'string', 'max:60'],
            'build_version' => ['nullable', 'string', 'max:60'],
            'start_time' => ['nullable', 'date_format:H:i'],
            'end_time' => ['nullable', 'date_format:H:i'],
            'notes' => ['nullable', 'string', 'max:5000'],
        ];

        if ($this->filled('start_time') && $this->filled('end_time')) {
            $rules['end_time'][] = 'after_or_equal:start_time';
        }

        return $rules;
    }

    public function withValidator(Validator $validator): void
    {
        $validator->after(function (Validator $validator): void {
            if ($validator->errors()->has('module_id') || $validator->errors()->has('application_id')) {
                return;
            }

            if ($this->input('platform') === 'website' || ! $this->filled('application_id')) {
                return;
            }

            $application = Application::find($this->integer('application_id'));
            if ($application && $application->module_id !== $this->integer('module_id')) {
                $validator->errors()->add(
                    'application_id',
                    'Aplikasi yang dipilih harus berasal dari modul yang sama.'
                );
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
            'application_id.required_if' => 'Aplikasi wajib dipilih untuk platform Android / iOS.',
            'application_id.exists' => 'Aplikasi yang dipilih tidak valid.',
            'name.required' => 'Nama test session wajib diisi.',
            'name.max' => 'Nama test session maksimal 180 karakter.',
            'testing_date.required' => 'Tanggal testing wajib diisi.',
            'testing_date.date' => 'Format tanggal testing tidak valid.',
            'platform.required' => 'Platform wajib dipilih.',
            'platform.in' => 'Platform tidak valid.',
            'environment.required' => 'Environment wajib dipilih.',
            'environment.in' => 'Environment tidak valid.',
            'start_time.date_format' => 'Format waktu mulai harus JJ:MM.',
            'end_time.date_format' => 'Format waktu selesai harus JJ:MM.',
            'end_time.after_or_equal' => 'Waktu selesai harus sama atau setelah waktu mulai.',
        ];
    }
}
