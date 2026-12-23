<?php

namespace App\Support;

use Illuminate\Database\Eloquent\Builder;
use Symfony\Component\HttpFoundation\StreamedResponse;

class Csv
{
    /** Spreadsheet programs run cells that start with = + - @ as formulas. */
    public static function safe($value): string
    {
        $value = (string) $value;

        return preg_match('/^[=+\-@\t\r]/', $value) && ! is_numeric($value) ? "'".$value : $value;
    }

    /** @param callable(mixed): array $row */
    public static function download(string $name, array $headings, Builder $query, callable $row): StreamedResponse
    {
        return response()->streamDownload(function () use ($headings, $query, $row) {
            $out = fopen('php://output', 'w');
            fwrite($out, "\xEF\xBB\xBF"); // so Excel reads Hindi correctly
            fputcsv($out, $headings);
            $query->chunkById(200, function ($items) use ($out, $row) {
                foreach ($items as $item) {
                    fputcsv($out, array_map([self::class, 'safe'], $row($item)));
                }
            });
            fclose($out);
        }, $name, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }
}
