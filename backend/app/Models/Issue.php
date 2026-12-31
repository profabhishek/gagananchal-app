<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;

class Issue extends Model
{
    public const STATUS_DRAFT = 'draft';         // created, pages not converted yet

    public const STATUS_READY = 'ready';         // pages converted, not visible in the app

    public const STATUS_PUBLISHED = 'published'; // visible in the app

    /** The four categories of "Smriti Ke Sandarbh Se": key => [Hindi, English]. A null section is a normal issue. */
    public const SMRITI = [
        'videshi_kalam' => ['विदेशी क़लम से', 'Videshi Kalam Se'],
        'videshi_nanhi_kalam' => ['विदेशी नन्ही क़लम से', 'Videshi Nanhi Kalam Se'],
        'pravasi_kalam' => ['प्रवासी की क़लम से', 'Pravasi Ke Kalam Se'],
        'atal_kavita' => ['अटल बिहारी वाजपेयी जी की कविताओं का पुनर्मुद्रण', 'Atal Bihari Vajpayee Ji Ki Kavitaon Ka Punarmudran'],
    ];

    /** Validation of the fields that the Smriti forms share. */
    public const SMRITI_RULES = [
        'title' => ['nullable', 'string', 'max:255'],
        'title_hi' => ['nullable', 'string', 'max:255'],
        'author' => ['nullable', 'string', 'max:150'],
        'author_hi' => ['nullable', 'string', 'max:150'],
        'source_title' => ['nullable', 'string', 'max:150'],
    ];

    private const MONTHS_HI = [
        'january' => 'जनवरी', 'february' => 'फ़रवरी', 'march' => 'मार्च', 'april' => 'अप्रैल', 'may' => 'मई', 'june' => 'जून',
        'july' => 'जुलाई', 'august' => 'अगस्त', 'september' => 'सितंबर', 'october' => 'अक्टूबर', 'november' => 'नवंबर', 'december' => 'दिसंबर',
    ];

    protected $fillable = [
        'section', 'author', 'author_hi', 'country', 'source_title', 'title', 'title_hi', 'volume', 'issue_no', 'period', 'year', 'is_special',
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

    public function likes(): HasMany
    {
        return $this->hasMany(IssueLike::class);
    }

    public function comments(): HasMany
    {
        return $this->hasMany(IssueComment::class);
    }

    public function isSmriti(): bool
    {
        return $this->section !== null;
    }

    /** "Fiji" or "फ़ीजी" */
    public function countryName(string $lang = 'en'): ?string
    {
        return $this->country ? (string) ($lang === 'hi' ? config("countries_hi.{$this->country}") : config("countries.{$this->country}.0")) : null;
    }

    /** An entry without a title is called after its country, as in the printed special issue, else after its author. */
    public static function withSmritiTitle(array $data): array
    {
        $given = trim((string) ($data['title'] ?? ''));
        $givenHi = trim((string) ($data['title_hi'] ?? ''));
        if ($given === '' && $givenHi === '') {
            $country = $data['country'] ?? null;
            $given = trim((string) ($country ? config("countries.{$country}.0") : ($data['author'] ?? '')));
            $givenHi = trim((string) ($country ? config("countries_hi.{$country}") : ($data['author_hi'] ?? '')));
        }
        if ($given === '' && $givenHi === '') {
            throw ValidationException::withMessages(['title' => 'Write a title, or choose a country.']);
        }

        return ['title' => $given ?: $givenHi, 'title_hi' => $givenHi ?: null] + $data;
    }

    /** Gagananchal issues only (not the Smriti entries). */
    public function scopeJournal(Builder $query): Builder
    {
        return $query->whereNull('section');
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

    /** Short name as the app shows it: "मार्च–जून 2026", or "March–June 2026" in English. */
    public function label(string $lang = 'en'): string
    {
        if ($lang === 'hi' && $this->title_hi) {
            return $this->title_hi;
        }
        if ($this->period) {
            $period = preg_replace('/\s*[-–]\s*/u', '–', $this->period);
            if ($lang === 'hi') {
                $period = preg_replace_callback('/[a-z]+/i', fn ($m) => self::MONTHS_HI[strtolower($m[0])] ?? $m[0], $period);
            }

            return preg_match('/\d{4}/', $period) ? $period : trim($period.' '.$this->year);
        }

        return $this->title;
    }

    public function isPublished(): bool
    {
        return $this->status === self::STATUS_PUBLISHED;
    }
}
