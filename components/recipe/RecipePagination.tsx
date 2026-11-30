import {
    Pagination,
    PaginationContent,
    PaginationEllipsis,
    PaginationItem,
    PaginationLink,
    PaginationNext,
    PaginationPrevious,
} from "@/components/ui/pagination";

interface RecipePaginationProps {
    currentPage: number;
    totalPages: number;
    buildPageUrl: (page: number) => string;
}

/** Which page numbers to show: all of them up to 5 pages, otherwise a window around the current page. */
function getPageRange(currentPage: number, totalPages: number): number[] {
    const maxVisible = 5;
    if (totalPages <= maxVisible) return Array.from({ length: totalPages }, (_, i) => i + 1);
    if (currentPage <= 3) return [1, 2, 3, 4];
    if (currentPage >= totalPages - 2) return [totalPages - 3, totalPages - 2, totalPages - 1, totalPages];
    return [currentPage - 1, currentPage, currentPage + 1];
}

/** Page links for the recipes and favorites grids. Renders nothing when everything fits on one page. */
export function RecipePagination({ currentPage, totalPages, buildPageUrl }: RecipePaginationProps) {
    if (totalPages <= 1) return null;
    const pageRange = getPageRange(currentPage, totalPages);

    return (
        <Pagination className="mt-4">
            <PaginationContent>
                <PaginationItem>
                    <PaginationPrevious
                        href={currentPage > 1 ? buildPageUrl(currentPage - 1) : "#"}
                        aria-disabled={currentPage === 1}
                        className={currentPage === 1 ? "pointer-events-none opacity-50" : ""}
                    />
                </PaginationItem>

                {currentPage > 3 && totalPages > 5 && (
                    <>
                        <PaginationItem>
                            <PaginationLink href={buildPageUrl(1)}>1</PaginationLink>
                        </PaginationItem>
                        <PaginationItem>
                            <PaginationEllipsis />
                        </PaginationItem>
                    </>
                )}

                {pageRange.map((page) => (
                    <PaginationItem key={page}>
                        <PaginationLink href={buildPageUrl(page)} isActive={page === currentPage}>
                            {page}
                        </PaginationLink>
                    </PaginationItem>
                ))}

                {currentPage < totalPages - 2 && totalPages > 5 && (
                    <>
                        <PaginationItem>
                            <PaginationEllipsis />
                        </PaginationItem>
                        <PaginationItem>
                            <PaginationLink href={buildPageUrl(totalPages)}>{totalPages}</PaginationLink>
                        </PaginationItem>
                    </>
                )}

                <PaginationItem>
                    <PaginationNext
                        href={currentPage < totalPages ? buildPageUrl(currentPage + 1) : "#"}
                        aria-disabled={currentPage === totalPages}
                        className={currentPage === totalPages ? "pointer-events-none opacity-50" : ""}
                    />
                </PaginationItem>
            </PaginationContent>
        </Pagination>
    );
}
