<?php

namespace App\Models;

use Illuminate\Auth\Authenticatable;
use Illuminate\Contracts\Auth\Authenticatable as AuthenticatableContract;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Laravel\Sanctum\HasApiTokens;

/** A reader who logged in on Android with Google or a mobile OTP. */
class AppUser extends Model implements AuthenticatableContract
{
    use Authenticatable;
    use HasApiTokens;

    /** Readers have no password or "remember me" column; they log in with Google or an SMS OTP. */
    public function getRememberTokenName()
    {
        return '';
    }

    protected $fillable = [
        'name', 'email', 'phone', 'google_id', 'avatar_url', 'login_method', 'platform', 'app_version',
        'latitude', 'longitude', 'location_accuracy_m', 'city', 'state', 'country', 'country_code',
        'location_source', 'location_updated_at', 'ip', 'last_seen_at',
    ];

    protected $hidden = ['google_id'];

    protected function casts(): array
    {
        return [
            'latitude' => 'float',
            'longitude' => 'float',
            'location_accuracy_m' => 'integer',
            'location_updated_at' => 'datetime',
            'last_seen_at' => 'datetime',
        ];
    }

    public function devices(): HasMany
    {
        return $this->hasMany(Device::class);
    }

    /** Phone shown as +91 98765 43210. */
    public function displayPhone(): ?string
    {
        if (! $this->phone || strlen($this->phone) !== 12) {
            return $this->phone;
        }

        return '+91 '.substr($this->phone, 2, 5).' '.substr($this->phone, 7);
    }

    public function locationLabel(): string
    {
        return implode(', ', array_filter([$this->city, $this->state, $this->country])) ?: '—';
    }

    public function mapUrl(): ?string
    {
        return ($this->latitude !== null && $this->longitude !== null)
            ? 'https://www.google.com/maps?q='.$this->latitude.','.$this->longitude
            : null;
    }

    /** What the app receives about the logged-in user. */
    public function toApi(): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'phone' => $this->displayPhone(),
            'avatar_url' => $this->avatar_url,
            'login_method' => $this->login_method,
            'has_location' => $this->location_source === 'gps',
            'city' => $this->city,
            'state' => $this->state,
            'country' => $this->country,
        ];
    }
}
