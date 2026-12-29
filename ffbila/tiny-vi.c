// SPDX-License-Identifier: Apache-2.0
// Standalone bridge. Linking with TinyASR introduces GPL obligations.
#include "tinyasr.h"
#include <stdio.h>
#ifdef _WIN32
#include <fcntl.h>
#include <io.h>
#endif

static void drain(tinyasr_file *file) {
    const char *json;
    while ((json = tinyasr_file_next(file)) != NULL) puts(json);
}

int main(int argc, char **argv) {
    if (argc != 3) {
        fprintf(stderr, "tiny-vi ASR VAD < pcm-f32le\n");
        return 2;
    }
#ifdef _WIN32
    _setmode(_fileno(stdin), _O_BINARY);
#endif
    char err[512] = {0};
    tinyasr_models *models = tinyasr_load_file(argv[1], argv[2], err, sizeof err);
    if (!models) { fprintf(stderr, "%s\n", err); return 1; }
    tinyasr_file *file = tinyasr_file_new(models, "vi", 4, err, sizeof err);
    if (!file) {
        fprintf(stderr, "%s\n", err);
        tinyasr_free(models);
        return 1;
    }
    float pcm[4096];
    size_t n;
    while ((n = fread(pcm, sizeof(float), 4096, stdin))) {
        tinyasr_file_push(file, pcm, n);
        drain(file);
    }
    tinyasr_file_finish(file);
    drain(file);
    tinyasr_file_free(file);
    tinyasr_free(models);
    return ferror(stdin) || fflush(stdout) || ferror(stdout);
}
