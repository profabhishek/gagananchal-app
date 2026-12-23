<?php

namespace App\Models;

use App\Support\Phone;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** An article or poem sent from the app for one bi-monthly period. */
class Contribution extends Model
{
    public const STATUSES = ['new' => 'New', 'shortlisted' => 'Shortlisted', 'accepted' => 'Accepted', 'rejected' => 'Not selected'];

    protected $fillable = [
        'reg_no', 'contribution_period_id', 'app_user_id', 'topic_no', 'topic_hi', 'topic_en', 'kind', 'name', 'email',
        'phone', 'phone_country', 'body', 'file_path', 'file_name', 'file_mime', 'file_size', 'status', 'admin_note',
        'city', 'state', 'country', 'ip',
    ];

    public function period(): BelongsTo
    {
        return $this->belongsTo(ContributionPeriod::class, 'contribution_period_id');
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
            'reg_no' => $this->reg_no,
            'period_hi' => $this->period->label('hi'),
            'period_en' => $this->period->label('en'),
            'topic_hi' => $this->topic_hi,
            'topic_en' => $this->topic_en,
            'kind' => $this->kind,
            'has_file' => $this->file_path !== null,
            'submitted_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
