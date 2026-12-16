<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Storage;

class Issue extends Model
{
    public const STATUS_DRAFT = 'draft';         // created, pages not converted yet

    public const STATUS_READY = 'ready';         // pages converted, not visible in the app

    public const STATUS_PUBLISHED = 'published'; // visible in the app

    protected $fillable = [
        'title', 'title_hi', 'volume', 'issue_no', 'period', 'year', 'is_special',
        'released_on', 'source_url', 'cover_path', 'page_count', 'status', 'sort_order', 'published_at',
    ];

    protected function casts(): array
    {
        return [
            'is_special' => 'boolean',
            'released_on' => 'date',
            'published_at' => 'datetime',
            'volume' => 'integer',
            'year' => 'integer',
            'page_count' => 'integer',
            'sort_order' => 'integer',
        ];
    }

    public function pages(): HasMany
    {
        return $this->hasMany(IssuePage::class)->orderBy('page_no');
    }

    public function scopePublished(Builder $query): Builder
    {
        return $query->where('status', self::STATUS_PUBLISHED);
    }

    public function scopeNewestFirst(Builder $query): Builder
    {
        return $query->orderByDesc('sort_order')->orderByDesc('id');
    }

    /** Folder (relative to the "issues" disk) that holds this issue's files. */
    public function folder(): string
    {
        return (string) $this->id;
    }

    public function coverUrl(): ?string
    {
        return $this->cover_path ? Storage::disk('issues')->url($this->cover_path) : null;
    }

    public function isPublished(): bool
    {
        return $this->status === self::STATUS_PUBLISHED;
    }
}
