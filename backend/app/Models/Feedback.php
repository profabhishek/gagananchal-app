<?php

namespace App\Models;

use App\Support\Phone;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** A reader's feedback and suggestions on one of the last few issues. */
class Feedback extends Model
{
    /** Only the newest issues can be chosen. */
    public const ISSUES = 3;

    protected $table = 'feedback';

    protected $fillable = [
        'ref_no', 'app_user_id', 'issue_id', 'issue_hi', 'issue_en', 'name', 'email', 'phone', 'phone_country',
        'message', 'city', 'state', 'country', 'ip', 'read_at',
    ];

    protected function casts(): array
    {
        return ['read_at' => 'datetime'];
    }

    /** The published issues open for feedback, newest first. @return Collection<int, Issue> */
    public static function openIssues(): Collection
    {
        return Issue::published()->journal()->newestFirst()->limit(self::ISSUES)->get();
    }

    public function appUser(): BelongsTo
    {
        return $this->belongsTo(AppUser::class);
    }

    public function displayPhone(): string
    {
        return Phone::display($this->phone) ?? '';
    }

    public function locationLabel(): string
    {
        return implode(', ', array_filter([$this->city, $this->state, $this->country])) ?: '—';
    }

    public function toApi(): array
    {
        return [
            'ref_no' => $this->ref_no,
            'issue_hi' => $this->issue_hi,
            'issue_en' => $this->issue_en,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->displayPhone(),
            'message' => $this->message,
            'submitted_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
