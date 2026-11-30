<?php

namespace App\Support;

use Carbon\CarbonImmutable;

/**
 * Pulls volume, issue number, period and year out of the free-text titles used on
 * iccr.gov.in, e.g. "Gagananchal Vol-49 Issue 2-3 (March-June) 2026".
 */
class IssueTitleParser
{
    private const MONTHS = [
        'january' => 1, 'february' => 2, 'februry' => 2, 'march' => 3, 'april' => 4, 'may' => 5, 'june' => 6,
        'july' => 7, 'august' => 8, 'augest' => 8, 'september' => 9, 'october' => 10, 'november' => 11, 'december' => 12,
    ];

    /**
     * @return array{volume:?int, issue_no:?string, period:?string, year:?int, is_special:bool, released_on:?string, start_month:?int}
     */
    public static function parse(string $title, ?string $releasedText = null, ?string $volumeColumn = null): array
    {
        $t = preg_replace('/\s+/u', ' ', trim($title));

        $volume = null;
        if (preg_match('/\bVol(?:ume)?\.?\s*[-–:]?\s*(\d{1,3})\b/i', $t, $m)) {
            $volume = (int) $m[1];
        } elseif ($volumeColumn !== null && preg_match('/^\s*(\d{1,3})\s*$/', $volumeColumn, $m)) {
            $volume = (int) $m[1];
        }

        $issueNo = null;
        if (preg_match('/\b(?:Issue|No)\.?\s*[-–:]?\s*(\d{1,2}(?:\s*[-–]\s*\d{1,2})?)\b/i', $t, $m)) {
            $issueNo = preg_replace('/\s*[-–]\s*/', '-', $m[1]);
        } elseif (preg_match('/\b(\d{1,2})(?:st|nd|rd|th)\s+Edition\b/i', $t, $m)) {
            $issueNo = $m[1];
        }

        $monthNames = implode('|', array_keys(self::MONTHS));
        $period = null;
        $startMonth = null;
        if (preg_match('/\b('.$monthNames.')\b(?:\s*[-–]\s*\b('.$monthNames.')\b)?/i', $t, $m)) {
            $startMonth = self::MONTHS[strtolower($m[1])];
            $period = self::monthName($m[1]).(isset($m[2]) && $m[2] !== '' ? '-'.self::monthName($m[2]) : '');
        }

        $released = null;
        if ($releasedText && preg_match('#(\d{1,2})/(\d{1,2})/(\d{4})#', $releasedText, $m)) {
            $released = CarbonImmutable::createFromDate((int) $m[3], (int) $m[2], (int) $m[1])->toDateString();
        }

        $year = null;
        if (preg_match_all('/\b(19\d{2}|20\d{2})\b/', $t, $m)) {
            $year = (int) end($m[1]);
        } elseif ($released) {
            $year = (int) substr($released, 0, 4);
        }

        $isSpecial = (bool) preg_match('/special|visheshank|विशेषांक/iu', $t);

        return [
            'volume' => $volume,
            'issue_no' => $issueNo,
            'period' => $period,
            'year' => $year,
            'is_special' => $isSpecial,
            'released_on' => $released,
            'start_month' => $startMonth,
        ];
    }

    /** Chronological sort key: YYYYMM of the issue's first month (falls back to the release date). */
    public static function sortKey(?int $year, ?string $period, ?string $releasedOn): int
    {
        $month = null;
        if ($period && preg_match('/^([A-Za-z]+)/', $period, $m)) {
            $month = self::MONTHS[strtolower($m[1])] ?? null;
        }
        if ($year && $month) {
            return $year * 100 + $month;
        }
        if ($releasedOn) {
            return (int) str_replace('-', '', substr($releasedOn, 0, 7));
        }

        return $year ? $year * 100 : 0;
    }

    private static function monthName(string $raw): string
    {
        $n = self::MONTHS[strtolower($raw)];

        return date('F', mktime(0, 0, 0, $n, 1));
    }
}
