<?php

namespace App\Models;

use App\Support\Phone;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/** An article or poem sent from the app, for a two-month issue, on a topic, or in the general section. */
class Contribution extends Model
{
    public const STATUSES = ['new' => 'New', 'shortlisted' => 'Shortlisted', 'accepted' => 'Accepted', 'rejected' => 'Not selected'];

    protected $fillable = [
        'reg_no', 'contribution_period_id', 'contribution_topic_id', 'app_user_id', 'topic_no', 'topic_hi', 'topic_en', 'kind', 'name', 'email',
        'phone', 'phone_country', 'body', 'file_path', 'file_name', 'file_mime', 'file_size', 'status', 'admin_note',
        'city', 'state', 'country', 'ip',
    ];

    public function period(): BelongsTo
    {
        return $this->belongsTo(ContributionPeriod::class, 'contribution_period_id');
    }

    public function topic(): BelongsTo
    {
        return $this->belongsTo(ContributionTopic::class, 'contribution_topic_id');
    }

    /** Sent on a topic, not for a two-month issue. */
    public function isTopicWise(): bool
    {
        return $this->contribution_period_id === null && ! $this->isGeneral();
    }

    /** Sent in "Hindi literature / art / culture": no issue and no topic. A deleted topic leaves its name here. */
    public function isGeneral(): bool
    {
        return $this->contribution_period_id === null && $this->topic_hi === null;
    }

    /** "March–April 2027", "Topic-wise" or "Literature / art / culture" */
    public function sectionLabel(string $lang = 'en'): string
    {
        if ($this->isGeneral()) {
            return $lang === 'hi' ? 'हिन्दी साहित्य / कला / संस्कृति' : 'Literature / art / culture';
        }

        return $this->isTopicWise() ? ($lang === 'hi' ? 'विषय के अनुसार' : 'Topic-wise') : $this->period->label($lang);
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
            'section' => $this->isGeneral() ? 'general' : ($this->isTopicWise() ? 'topic' : 'period'),
            'period_hi' => $this->sectionLabel('hi'),
            'period_en' => $this->sectionLabel('en'),
            'topic_hi' => $this->topic_hi,
            'topic_en' => $this->topic_en,
            'kind' => $this->kind,
            'has_file' => $this->file_path !== null,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->displayPhone(),
            'body' => $this->body,
            'file_name' => $this->file_name,
            'submitted_at' => $this->created_at?->toIso8601String(),
        ];
    }
}
