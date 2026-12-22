<?php

namespace App\Http\Requests\Applications;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreApplicationRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    protected function prepareForValidation(): void
    {
        $code = is_string($this->code) ? strtoupper(trim($this->code)) : $this->code;
        $this->merge([
            'code' => $code === '' ? null : $code,
            'name' => is_string($this->name) ? trim($this->name) : $this->name,
            'website_url' => is_string($this->website_url) && trim($this->website_url) === ''
                ? null
                : (is_string($this->website_url) ? trim($this->website_url) : $this->website_url),
            'description' => is_string($this->description) && trim($this->description) === ''
                ? null
                : $this->description,
            'notes' => is_string($this->notes) && trim($this->notes) === ''
                ? null
                : $this->notes,
        ]);
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'module_id' => [
                'required',
                'integer',
                Rule::exists('modules', 'id')->whereNull('deleted_at'),
            ],
            'code' => ['nullable', 'string', 'max:40', 'regex:/^[A-Z0-9\-_]+$/', Rule::unique('applications', 'code')],
            'name' => ['required', 'string', 'max:150'],
            'description' => ['nullable', 'string', 'max:2000'],
            'website_url' => ['nullable', 'string', 'url:http,https', 'max:255'],
            'notes' => ['nullable', 'string', 'max:5000'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'module_id.required' => 'Modul wajib dipilih.',
            'module_id.exists' => 'Modul yang dipilih tidak valid.',
            'code.max' => 'Kode aplikasi maksimal 40 karakter.',
            'code.regex' => 'Kode hanya boleh berisi huruf, angka, tanda hubung (-), atau garis bawah (_).',
            'code.unique' => 'Kode aplikasi sudah digunakan.',
            'name.required' => 'Nama aplikasi wajib diisi.',
            'name.max' => 'Nama aplikasi maksimal 150 karakter.',
            'website_url.url' => 'URL website harus diawali http:// atau https://.',
            'website_url.max' => 'URL website maksimal 255 karakter.',
        ];
    }
}
