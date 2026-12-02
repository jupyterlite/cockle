/*
 * Utility to test that a command can read a file that is preloaded from its .data file.
 *
 * Writes the contents of the preloaded file to stdout.
 */

#include <stdio.h>

int main(int argc, char** argv) {
  const char* filename = "/usr/local/share/wasm-data/wasm-data.txt";
  FILE* fp = fopen(filename, "r");
  if (fp == NULL) {
    fprintf(stderr, "Unable to open file %s for reading\n", filename);
    return 1;
  }

  int ch;
  while ((ch = fgetc(fp)) != EOF) {
    putchar(ch);
  }
  fclose(fp);
  return 0;
}
