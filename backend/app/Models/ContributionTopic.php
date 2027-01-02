<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/** A topic on which articles and poems are invited, independent of the two-month issues. */
class ContributionTopic extends Model
{
    protected $fillable = ['title_hi', 'title_en', 'is_open', 'last_date', 'notified_at'];

    protected function casts(): array
    {
        return ['is_open' => 'boolean', 'last_date' => 'date:Y-m-d', 'notified_at' => 'datetime'];
    }

    public function contributions(): HasMany
    {
        return $this->hasMany(Contribution::class);
    }

    /** Entries are accepted now: opened by the admin and the last date (if any) has not passed. */
    public function acceptsEntries(): bool
    {
        return $this->is_open && ! ($this->last_date && ContributionPeriod::today()->toDateString() > $this->last_date->toDateString());
    }

    public function scopeAccepting(Builder $q): Builder
    {
        return $q->where('is_open', true)->where(fn ($w) => $w->whereNull('last_date')->orWhereDate('last_date', '>=', ContributionPeriod::today()->toDateString()));
    }

    public function toApi(): array
    {
        // the last date is not shown in the app; the topic still closes on it
        return ['id' => $this->id, 'hi' => $this->title_hi, 'en' => $this->title_en, 'last_date' => null];
    }
}
